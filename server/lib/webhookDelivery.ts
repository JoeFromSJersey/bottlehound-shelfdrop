import { getShelfStore } from '../store/shelfStore.js';
import type { Drop, Store } from '../types.js';
import { signWebhookPayload } from './webhook.js';
import { assertSafeWebhookUrl } from './webhookUrl.js';

export type WebhookEvent =
  | 'drop.published'
  | 'drop.status_changed'
  | 'drop.updated'
  | 'drop.deleted';

export async function dispatchWebhook(
  store: Store,
  event: WebhookEvent,
  drop: Drop | { id: string; bottleName?: string; status?: Drop['status']; priceCents?: number | null; updatedAt?: string },
): Promise<void> {
  if (!store.webhookUrl) return;
  await assertSafeWebhookUrl(store.webhookUrl);
  const secret = store.webhookSecret ?? '';
  const payload = {
    event,
    store: { slug: store.slug, name: store.name },
    drop: {
      id: drop.id,
      bottleName: 'bottleName' in drop ? drop.bottleName : undefined,
      status: 'status' in drop ? drop.status : undefined,
      priceCents: 'priceCents' in drop ? drop.priceCents : undefined,
      updatedAt: 'updatedAt' in drop ? drop.updatedAt : undefined,
    },
    sentAt: new Date().toISOString(),
  };
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'user-agent': 'ShelfDrop-Webhook/0.1',
  };
  if (secret) {
    headers['x-shelfdrop-signature'] = signWebhookPayload(secret, body);
  }

  let success = false;
  let statusCode: number | null = null;
  let responseBody = '';

  try {
    const res = await fetch(store.webhookUrl, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    statusCode = res.status;
    responseBody = (await res.text()).slice(0, 500);
    success = res.ok;
  } catch (err) {
    responseBody = err instanceof Error ? err.message : 'Request failed';
  }

  const shelf = await getShelfStore();
  await shelf.addWebhookDelivery({
    storeId: store.id,
    event,
    payload,
    success,
    statusCode,
    responseBody,
  });
}