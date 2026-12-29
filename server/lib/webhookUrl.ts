import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
]);

function isPrivateOrSpecialIp(ip: string): boolean {
  if (ip === '::1') return true;
  const v = isIP(ip);
  if (v === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (v === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80')) return true;
  }
  return false;
}

export async function assertSafeWebhookUrl(raw: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw Object.assign(new Error('Webhook URL must be a valid HTTPS address.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  if (parsed.protocol !== 'https:') {
    throw Object.assign(new Error('Webhook URL must use HTTPS.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  if (parsed.username || parsed.password) {
    throw Object.assign(new Error('Webhook URL cannot include credentials.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith('.localhost')) {
    throw Object.assign(new Error('Webhook URL host is not allowed.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  if (isPrivateOrSpecialIp(host)) {
    throw Object.assign(new Error('Webhook URL must be a public address.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  if (host === '169.254.169.254') {
    throw Object.assign(new Error('Webhook URL must be a public address.'), {
      status: 400,
      code: 'invalid_webhook_url',
    });
  }
  const resolved = await lookup(host, { all: true });
  for (const entry of resolved) {
    if (isPrivateOrSpecialIp(entry.address)) {
      throw Object.assign(new Error('Webhook URL resolves to a private address.'), {
        status: 400,
        code: 'invalid_webhook_url',
      });
    }
  }
  return parsed.toString();
}