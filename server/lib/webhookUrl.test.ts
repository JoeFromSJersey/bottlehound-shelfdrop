import { describe, expect, it } from 'vitest';
import { assertSafeWebhookUrl } from './webhookUrl.js';

describe('assertSafeWebhookUrl', () => {
  it('accepts public https endpoints', async () => {
    const url = await assertSafeWebhookUrl('https://example.com/webhooks/shelfdrop');
    expect(url).toMatch(/^https:\/\/example\.com/);
  });

  it('rejects loopback and non-https targets', async () => {
    await expect(assertSafeWebhookUrl('http://example.com/hook')).rejects.toMatchObject({
      code: 'invalid_webhook_url',
    });
    await expect(assertSafeWebhookUrl('https://127.0.0.1/hook')).rejects.toMatchObject({
      code: 'invalid_webhook_url',
    });
    await expect(assertSafeWebhookUrl('https://localhost/hook')).rejects.toMatchObject({
      code: 'invalid_webhook_url',
    });
  });
});