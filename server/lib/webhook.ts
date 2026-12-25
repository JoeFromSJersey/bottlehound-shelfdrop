import { createHmac, randomBytes } from 'node:crypto';

export function generateWebhookSecret(): string {
  return randomBytes(24).toString('hex');
}

export function signWebhookPayload(secret: string, body: string): string {
  const sig = createHmac('sha256', secret).update(body, 'utf8').digest('hex');
  return `sha256=${sig}`;
}

export function verifyWebhookSignature(
  secret: string,
  body: string,
  signatureHeader: string | undefined,
): boolean {
  if (!signatureHeader) return false;
  const expected = signWebhookPayload(secret, body);
  return timingSafeEqual(expected, signatureHeader.trim());
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}