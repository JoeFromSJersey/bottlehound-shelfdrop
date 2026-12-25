import { describe, expect, it } from 'vitest';
import { signWebhookPayload, verifyWebhookSignature } from './webhook.js';

describe('webhook signing', () => {
  it('signs and verifies HMAC-SHA256 payloads', () => {
    const secret = 'test-secret';
    const body = JSON.stringify({ event: 'drop.published' });
    const sig = signWebhookPayload(secret, body);
    expect(sig.startsWith('sha256=')).toBe(true);
    expect(verifyWebhookSignature(secret, body, sig)).toBe(true);
    expect(verifyWebhookSignature(secret, body, 'sha256=deadbeef')).toBe(false);
  });
});