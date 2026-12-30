import type { DropDraft } from './dropDraft';
import type { Drop, DropStatus, ExtractedBottle, Store } from '../types';
import { authHeaders } from './sessionAuth';

const API = '/api';

async function json<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? res.statusText);
  return data;
}

async function ownerFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const auth = await authHeaders();
  for (const [k, v] of Object.entries(auth)) headers.set(k, v);
  return fetch(`${API}${path}`, { ...init, headers, credentials: 'include' });
}

export const api = {
  health: async () => json<{ ok: boolean }>(await fetch(`${API}/health`)),

  getStore: async (slug: string) =>
    json<{ store: Store; drops: Drop[] }>(await fetch(`${API}/stores/${slug}`)),

  me: async () => {
    try {
      return await json<{ user: { id: string; email: string } }>(await ownerFetch('/auth/me'));
    } catch {
      return null;
    }
  },

  myStores: async () => json<{ stores: Store[] }>(await ownerFetch('/me/stores')),

  createStore: async (body: Partial<Store>) =>
    json<{ store: Store }>(
      await ownerFetch('/me/stores', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  updateStore: async (storeId: string, body: Partial<Store>) =>
    json<{ store: Store }>(
      await ownerFetch(`/me/stores/${storeId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  createDrop: async (storeId: string, body: DropDraft) =>
    json<{ drop: Drop }>(
      await ownerFetch(`/me/stores/${storeId}/drops`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  setDropStatus: async (dropId: string, status: DropStatus) =>
    json<{ drop: Drop }>(
      await ownerFetch(`/me/drops/${dropId}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      }),
    ),

  updateDrop: async (dropId: string, body: DropDraft & { status?: DropStatus }) =>
    json<{ drop: Drop }>(
      await ownerFetch(`/me/drops/${dropId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  deleteDrop: async (dropId: string) =>
    json<{ ok: boolean }>(
      await ownerFetch(`/me/drops/${dropId}`, {
        method: 'DELETE',
      }),
    ),

  extractPhoto: async (file: File) => {
    const fd = new FormData();
    fd.append('photo', file);
    const res = await fetch(`${API}/extract`, { method: 'POST', body: fd });
    const data = (await res.json()) as {
      data?: ExtractedBottle;
      source?: string;
      error?: string;
      code?: string;
    };
    if (!res.ok) {
      throw new Error(data.error ?? res.statusText);
    }
    if (!data.data) {
      throw new Error(data.error ?? 'Could not read photo');
    }
    return { data: data.data, source: data.source ?? 'unknown' };
  },

  webhookTest: async (storeId: string) =>
    json<{ ok: boolean }>(await ownerFetch(`/me/stores/${storeId}/webhook-test`, { method: 'POST' })),

  webhookDeliveries: async (storeId: string) =>
    json<{ deliveries: Array<Record<string, unknown>> }>(
      await ownerFetch(`/me/stores/${storeId}/webhook-deliveries`),
    ),

  rotateWebhookSecret: async (storeId: string) =>
    json<{ webhookSecret: string }>(
      await ownerFetch(`/me/stores/${storeId}/rotate-webhook-secret`, { method: 'POST' }),
    ),

  resetDemo: async () =>
    json<{ ok: boolean }>(await fetch(`${API}/demo/reset`, { method: 'POST' })),
};