import type { Drop, DropStatus, ExtractedBottle, Store } from '../types';

const API = '/api';

async function json<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? res.statusText);
  return data;
}

export const api = {
  health: async () => json<{ ok: boolean }>(await fetch(`${API}/health`)),

  getStore: async (slug: string) =>
    json<{ store: Store; drops: Drop[] }>(await fetch(`${API}/stores/${slug}`)),

  signUp: async (email: string, password: string) =>
    json<{ user: { id: string; email: string } }>(
      await fetch(`${API}/auth/sign-up`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }),
    ),

  signIn: async (email: string, password: string) =>
    json<{ user: { id: string; email: string }; token: string }>(
      await fetch(`${API}/auth/sign-in`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      }),
    ),

  signOut: async () => {
    await fetch(`${API}/auth/sign-out`, { method: 'POST', credentials: 'include' });
  },

  me: async () => {
    try {
      return await json<{ user: { id: string; email: string } }>(
        await fetch(`${API}/auth/me`, { credentials: 'include' }),
      );
    } catch {
      return null;
    }
  },

  myStores: async () =>
    json<{ stores: Store[] }>(await fetch(`${API}/me/stores`, { credentials: 'include' })),

  createStore: async (body: Partial<Store>) =>
    json<{ store: Store }>(
      await fetch(`${API}/me/stores`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  updateStore: async (storeId: string, body: Partial<Store>) =>
    json<{ store: Store }>(
      await fetch(`${API}/me/stores/${storeId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  createDrop: async (storeId: string, body: Record<string, unknown>) =>
    json<{ drop: Drop }>(
      await fetch(`${API}/me/stores/${storeId}/drops`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    ),

  setDropStatus: async (dropId: string, status: DropStatus) =>
    json<{ drop: Drop }>(
      await fetch(`${API}/me/drops/${dropId}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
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
    json<{ ok: boolean }>(
      await fetch(`${API}/me/stores/${storeId}/webhook-test`, {
        method: 'POST',
        credentials: 'include',
      }),
    ),

  webhookDeliveries: async (storeId: string) =>
    json<{ deliveries: Array<Record<string, unknown>> }>(
      await fetch(`${API}/me/stores/${storeId}/webhook-deliveries`, {
        credentials: 'include',
      }),
    ),

  rotateWebhookSecret: async (storeId: string) =>
    json<{ webhookSecret: string }>(
      await fetch(`${API}/me/stores/${storeId}/rotate-webhook-secret`, {
        method: 'POST',
        credentials: 'include',
      }),
    ),

  resetDemo: async () =>
    json<{ ok: boolean }>(await fetch(`${API}/demo/reset`, { method: 'POST' })),
};