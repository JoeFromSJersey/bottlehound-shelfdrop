import { isAmplifyBackendConfigured } from '../lib/amplifyBackend.js';
import { ServiceUnavailableError } from '../lib/serviceErrors.js';
import { isDeployedRuntime } from '../lib/runtime.js';
import type { Drop, DropStatus, Store, WebhookDelivery } from '../types.js';
import { memoryStore } from './memoryStore.js';
import { ensurePostgresReady, isPostgresShelfEnabled, postgresShelfStore } from './postgresShelfStore.js';

export type ShelfStore = {
  resetDemoDrops(): Promise<void> | void;
  getStoreBySlug(slug: string): Promise<Store | undefined> | Store | undefined;
  getStoreById(id: string): Promise<Store | undefined> | Store | undefined;
  listStoresForOwner(ownerId: string): Promise<Store[]> | Store[];
  createStore(input: Omit<Store, 'id' | 'updatedAt' | 'isDemo'>): Promise<Store> | Store;
  updateStore(id: string, patch: Partial<Store>): Promise<Store | null> | Store | null;
  listDropsForStore(storeId: string): Promise<Drop[]> | Drop[];
  getDrop(id: string): Promise<Drop | undefined> | Drop | undefined;
  createDrop(
    storeId: string,
    data: Omit<Drop, 'id' | 'storeId' | 'createdAt' | 'updatedAt' | 'status'>,
    status?: DropStatus,
  ): Promise<Drop> | Drop;
  updateDrop(id: string, patch: Partial<Drop>): Promise<Drop | null> | Drop | null;
  deleteDrop(id: string): Promise<boolean> | boolean;
  setDropStatus(id: string, status: DropStatus): Promise<Drop | null> | Drop | null;
  addWebhookDelivery(
    entry: Omit<WebhookDelivery, 'id' | 'createdAt'>,
  ): Promise<WebhookDelivery> | WebhookDelivery;
  listWebhookDeliveries(storeId: string): Promise<WebhookDelivery[]> | WebhookDelivery[];
};

let cached: 'postgres' | 'memory' | null = null;

async function postgresReachableWithRetry(): Promise<boolean> {
  const delays = [0, 400, 800, 1200, 2000];
  for (const waitMs of delays) {
    if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
    try {
      await ensurePostgresReady();
      if (await isPostgresShelfEnabled()) return true;
    } catch (e) {
      console.error('[shelf] postgres probe:', e);
    }
  }
  return false;
}

async function mode(): Promise<'postgres' | 'memory'> {
  if (cached) return cached;
  if (isDeployedRuntime()) {
    if (!(await postgresReachableWithRetry())) {
      throw new ServiceUnavailableError();
    }
    cached = 'postgres';
    return cached;
  }
  if (isAmplifyBackendConfigured() && (await isPostgresShelfEnabled())) {
    cached = 'postgres';
  } else {
    cached = 'memory';
  }
  return cached;
}

export async function initShelfStore(): Promise<void> {
  if (cached === 'postgres') return;
  if (isDeployedRuntime()) {
    if (!(await postgresReachableWithRetry())) {
      cached = null;
      throw new ServiceUnavailableError();
    }
    cached = 'postgres';
    return;
  }
  if (isAmplifyBackendConfigured() && (await isPostgresShelfEnabled())) {
    await ensurePostgresReady();
    cached = 'postgres';
  } else if (!cached) {
    cached = 'memory';
  }
}

export async function getShelfStore(): Promise<ShelfStore> {
  return (await mode()) === 'postgres' ? postgresShelfStore : memoryStore;
}

export async function callShelf<T>(
  fn: (store: ShelfStore) => T | Promise<T>,
): Promise<T> {
  const store = await getShelfStore();
  return fn(store);
}