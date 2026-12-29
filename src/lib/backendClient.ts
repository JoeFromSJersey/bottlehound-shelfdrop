import { createClient, type BackendClient } from '@aws-amplifygen3/backend-client-js';

type PublicConfig = {
  backendUrl: string;
  publishableKey: string;
};

let client: BackendClient | null = null;
let initPromise: Promise<BackendClient | null> | null = null;

async function loadConfig(): Promise<PublicConfig | null> {
  const res = await fetch('/api/public-config');
  if (!res.ok) return null;
  const data = (await res.json()) as PublicConfig;
  if (!data.backendUrl || !data.publishableKey) return null;
  return data;
}

export async function getBackendClient(): Promise<BackendClient | null> {
  if (client) return client;
  if (!initPromise) {
    initPromise = (async () => {
      const cfg = await loadConfig();
      if (!cfg) return null;
      client = createClient(cfg.backendUrl, cfg.publishableKey, {
        auth: { authMode: 'token', sessionStore: 'localStorage' },
      });
      return client;
    })();
  }
  return initPromise;
}