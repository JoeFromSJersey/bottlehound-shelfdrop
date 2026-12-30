import type { Request } from 'express';
import { isDeployedRuntime } from './runtime.js';

/**
 * Proxy hops to trust for `X-Forwarded-For` on Amplify Gen 3 hosting.
 * @see @aws-amplifygen3/adapter-nodejs — viewer IP is the fourth entry from the end;
 * the three after it are platform proxies; earlier entries may be client-supplied.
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
 * Viewer IP from an `X-Forwarded-For` chain on Amplify / CloudFront.
 * CloudFront appends the TCP viewer to the end; Amplify adds three proxy hops after the viewer.
 */
export function clientIpFromXForwardedFor(xff: string, hopsFromEnd = trustProxyHops()): string | null {
  const parts = splitXForwardedFor(xff);
  if (parts.length === 0) return null;
  if (parts.length >= hopsFromEnd && hopsFromEnd > 0) {
    return parts[parts.length - hopsFromEnd] ?? null;
  }
  return parts[parts.length - 1] ?? null;
}

/** Viewer hop: last four XFF entries are viewer + three Amplify proxies (tail survives forged prefixes). */
export function viewerIpFromAmplifyXffParts(parts: string[]): string | null {
  if (parts.length === 0) return null;
  if (parts.length >= 4) {
    return parts[parts.length - 4] ?? null;
  }
  return parts[parts.length - 1] ?? null;
}

/**
 * Client IP for rate limiting behind Amplify / CloudFront.
 *
 * On deployed Amplify compute, use Express `req.ip` with `trust proxy` set to four hops so the
 * framework extracts the viewer from `X-Forwarded-For`. Do not trust client `CloudFront-Viewer-Address`
 * or raw socket addresses. Locally, fall back to manual XFF parsing or `req.ip`.
 */
export function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const parts = splitXForwardedFor(xff);
    if (isDeployedRuntime()) {
      const viewer = viewerIpFromAmplifyXffParts(parts);
      if (viewer) return viewer;
    }
    const fromChain = clientIpFromXForwardedFor(xff);
    if (fromChain) return fromChain;
  }

  if (!isDeployedRuntime() && trustProxyHops() > 1) {
    const viaExpress = req.ip?.replace(/^::ffff:/, '').trim();
    if (viaExpress) return viaExpress;
  }

  if (!isDeployedRuntime()) {
    const viewer = req.headers['cloudfront-viewer-address'];
    if (typeof viewer === 'string') {
      const ip = parseIpToken(viewer.trim());
      if (ip) return ip;
    }
  }

  const sock = req.socket?.remoteAddress?.replace(/^::ffff:/, '') ?? '';
  if (sock) return sock;
  return 'unknown';
}

export function hashIpForDiagnostics(ip: string): string {
  return Buffer.from(ip).toString('base64url').slice(0, 12);
}