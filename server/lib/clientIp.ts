import type { Request } from 'express';
import { isInfrastructureHop } from './awsIpRanges.js';
import { isDeployedRuntime } from './runtime.js';

/**
 * Proxy hops to trust for `X-Forwarded-For` on local dev / legacy paths.
 */
export function trustProxyHops(): number {
  const raw = process.env.SHELFDROP_TRUST_PROXY_HOPS ?? process.env.TRUST_PROXY_HOPS;
  if (raw !== undefined && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return isDeployedRuntime() ? 4 : 1;
}

/** Strip `:port` from `CloudFront-Viewer-Address` or an XFF token. */
export function parseIpToken(token: string): string | null {
  const t = token.trim();
  if (!t) return null;
  if (t.startsWith('[') && t.includes(']:')) {
    return t.slice(1, t.indexOf(']:')) || null;
  }
  const lastColon = t.lastIndexOf(':');
  if (lastColon > 0 && t.includes('.') && /^\d+$/.test(t.slice(lastColon + 1))) {
    return t.slice(0, lastColon);
  }
  return t;
}

export function splitXForwardedFor(xff: string): string[] {
  return xff
    .split(',')
    .map((p) => parseIpToken(p))
    .filter((p): p is string => Boolean(p));
}

/**
 * Walk `X-Forwarded-For` from the right; skip AWS (CloudFront / regional EC2) hops.
 * First non-AWS address is the visitor TCP source CloudFront saw.
 */
export function viewerIpFromXffPartsSkippingAws(
  parts: string[],
  isInfra: (ip: string) => boolean = isInfrastructureHop,
): string | null {
  for (let i = parts.length - 1; i >= 0; i--) {
    const ip = parts[i]!;
    if (!isInfra(ip)) return ip;
  }
  return null;
}

/**
 * @deprecated Fixed offset from end; unstable on Amplify when chain length varies.
 */
export function clientIpFromXForwardedFor(xff: string, hopsFromEnd = trustProxyHops()): string | null {
  const parts = splitXForwardedFor(xff);
  if (parts.length === 0) return null;
  if (parts.length >= hopsFromEnd && hopsFromEnd > 0) {
    return parts[parts.length - hopsFromEnd] ?? null;
  }
  return parts[parts.length - 1] ?? null;
}

/** @deprecated */
export function viewerIpFromAmplifyXffParts(parts: string[]): string | null {
  if (parts.length === 0) return null;
  if (parts.length >= 4) {
    return parts[parts.length - 4] ?? null;
  }
  return parts[parts.length - 1] ?? null;
}

export type ClientIpDiagnostics = {
  at: string;
  xForwardedForRaw: string | null;
  xffParts: string[];
  cloudFrontViewerAddress: string | null;
  xRealIp: string | null;
  trueClientIp: string | null;
  socketRemoteAddress: string | null;
  viewerFromAwsSkip: string | null;
  chosenIp?: string;
};

export function getClientIpDiagnostics(req: Request): ClientIpDiagnostics {
  const xff = req.headers['x-forwarded-for'];
  const xForwardedForRaw = typeof xff === 'string' ? xff : null;
  const xffParts = xForwardedForRaw ? splitXForwardedFor(xForwardedForRaw) : [];
  const cf = req.headers['cloudfront-viewer-address'];
  const xReal = req.headers['x-real-ip'];
  const tci = req.headers['true-client-ip'];
  return {
    at: new Date().toISOString(),
    xForwardedForRaw,
    xffParts,
    cloudFrontViewerAddress: typeof cf === 'string' ? cf : null,
    xRealIp: typeof xReal === 'string' ? xReal : null,
    trueClientIp: typeof tci === 'string' ? tci : null,
    socketRemoteAddress: req.socket?.remoteAddress?.replace(/^::ffff:/, '') ?? null,
    viewerFromAwsSkip: xffParts.length ? viewerIpFromXffPartsSkippingAws(xffParts) : null,
  };
}

/**
 * Client IP for rate limiting behind Amplify / CloudFront.
 * On deploy: right-to-left XFF walk skipping AWS-published ranges (bundled ip-ranges.json).
 */
export function getClientIp(req: Request): string {
  const diag = getClientIpDiagnostics(req);

  if (isDeployedRuntime()) {
    const cfRaw = diag.cloudFrontViewerAddress;
    const cfIp = cfRaw ? parseIpToken(cfRaw.trim()) : null;
    const firstHop = diag.xffParts[0];
    // Amplify/CloudFront prepends the viewer TCP source as XFF[0]; matches Viewer-Address (preview logs).
    // Edge/NAT addresses are often in AWS ranges — still one stable bucket per TCP source.
    if (cfIp && firstHop === cfIp) {
      return cfIp;
    }
    const xffViewer = diag.xffParts.length ? diag.viewerFromAwsSkip : null;
    if (xffViewer) return xffViewer;
    if (cfIp && !isInfrastructureHop(cfIp)) {
      return cfIp;
    }
    if (cfIp) {
      return cfIp;
    }
  }

  const xff = diag.xForwardedForRaw;
  if (xff) {
    const fromChain = clientIpFromXForwardedFor(xff);
    if (fromChain) return fromChain;
  }

  if (!isDeployedRuntime() && trustProxyHops() > 1) {
    const viaExpress = req.ip?.replace(/^::ffff:/, '').trim();
    if (viaExpress) return viaExpress;
  }

  if (!isDeployedRuntime()) {
    const cf = diag.cloudFrontViewerAddress;
    if (cf) {
      const ip = parseIpToken(cf.trim());
      if (ip) return ip;
    }
  }

  if (diag.socketRemoteAddress) return diag.socketRemoteAddress;
  return 'unknown';
}

export function hashIpForDiagnostics(ip: string): string {
  return Buffer.from(ip).toString('base64url').slice(0, 12);
}