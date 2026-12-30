import type { Request } from 'express';

/**
 * Client IP for rate limiting behind Amplify / CloudFront.
 *
 * CloudFront sets `CloudFront-Viewer-Address` to the viewer IP; clients cannot forge it on
 * traffic that actually passed through CloudFront. When that header is absent (local tests),
 * Express `req.ip` is used with `trust proxy` set to 1 so only the immediate proxy hop is
 * trusted — a raw `X-Forwarded-For` from the TCP client is not used as the identity.
 */
export function getClientIp(req: Request): string {
  const viewer = req.headers['cloudfront-viewer-address'];
  if (typeof viewer === 'string') {
    const trimmed = viewer.trim();
    if (trimmed.includes(':') && trimmed.includes('.')) {
      return trimmed.slice(0, trimmed.lastIndexOf(':'));
    }
    if (trimmed.includes('.') || trimmed.includes(':')) {
      return trimmed;
    }
  }
  // Without a platform viewer header, do not trust a client-supplied X-Forwarded-For chain.
  if (req.headers['x-forwarded-for']) {
    const remote = req.socket?.remoteAddress?.replace(/^::ffff:/, '') ?? '';
    if (remote) return remote;
  }
  return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
}