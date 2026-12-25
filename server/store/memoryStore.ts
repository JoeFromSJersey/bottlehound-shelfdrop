import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { v4 as uuid } from 'uuid';
import type { Drop, DropStatus, Store, WebhookDelivery } from '../types.js';
import {
  createDemoDrops,
  createDemoStore,
  DEMO_OWNER_ID,
  DEMO_SLUG,
  DEMO_STORE_ID,
} from '../lib/demoSeed.js';

function resolveDataDir(): string {
  if (process.env.SHELFDROP_DATA_DIR) return process.env.SHELFDROP_DATA_DIR;
  if (process.env.AWS_LAMBDA_HTTP_ENDPOINT || process.env.AWS_EXECUTION_ENV) {
    return '/tmp/shelfdrop-data';
  }
  return path.join(process.cwd(), 'data');
}

const DATA_DIR = resolveDataDir();
const DATA_FILE = path.join(DATA_DIR, 'shelfdrop-store.json');

interface SessionUser {
  id: string;
  email: string;
}

interface Persisted {
  stores: Store[];
  drops: Drop[];
  webhookDeliveries: WebhookDelivery[];
  users: Record<string, { id: string; email: string; password: string }>;
  sessions: Record<string, string>;
}

function empty(): Persisted {
  const demoStore = createDemoStore();
  return {
    stores: [demoStore],
    drops: createDemoDrops(demoStore.id),
    webhookDeliveries: [],
    users: {
      [DEMO_OWNER_ID]: {
        id: DEMO_OWNER_ID,
        email: 'demo@pinebarrensspirits.local',
        password: 'demo-not-for-production',
      },
    },
    sessions: {},
  };
}

function load(): Persisted {
  try {
    if (!existsSync(DATA_FILE)) {
      return empty();
    }
    const raw = readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Persisted;
    const hasDemo = parsed.stores.some((s) => s.slug === DEMO_SLUG);
    if (!hasDemo) {
      const demoStore = createDemoStore();
      parsed.stores.push(demoStore);
      parsed.drops.push(...createDemoDrops(demoStore.id));
    }
    return parsed;
  } catch {
    return empty();
  }
}

function save(data: Persisted): void {
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Read-only or ephemeral compute (Amplify): keep state in memory only.
  }
}

let state = load();

function touch(): void {
  save(state);
}

export const memoryStore = {
  resetDemoDrops(): void {
    state.drops = state.drops.filter((d) => d.storeId !== DEMO_STORE_ID);
    state.drops.push(...createDemoDrops(DEMO_STORE_ID));
    const store = state.stores.find((s) => s.id === DEMO_STORE_ID);
    if (store) store.updatedAt = new Date().toISOString();
    touch();
  },

  getStoreBySlug(slug: string): Store | undefined {
    return state.stores.find((s) => s.slug === slug);
  },

  getStoreById(id: string): Store | undefined {
    return state.stores.find((s) => s.id === id);
  },

  listStoresForOwner(ownerId: string): Store[] {
    return state.stores.filter((s) => s.ownerId === ownerId && !s.isDemo);
  },

  createStore(input: Omit<Store, 'id' | 'updatedAt' | 'isDemo'>): Store {
    const store: Store = {
      ...input,
      id: uuid(),
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    state.stores.push(store);
    touch();
    return store;
  },

  updateStore(id: string, patch: Partial<Store>): Store | null {
    const idx = state.stores.findIndex((s) => s.id === id);
    if (idx < 0) return null;
    state.stores[idx] = {
      ...state.stores[idx],
      ...patch,
      id: state.stores[idx].id,
      updatedAt: new Date().toISOString(),
    };
    touch();
    return state.stores[idx];
  },

  listDropsForStore(storeId: string): Drop[] {
    return state.drops
      .filter((d) => d.storeId === storeId)
      .sort((a, b) => a.bottleName.localeCompare(b.bottleName));
  },

  getDrop(id: string): Drop | undefined {
    return state.drops.find((d) => d.id === id);
  },

  createDrop(
    storeId: string,
    data: Omit<Drop, 'id' | 'storeId' | 'createdAt' | 'updatedAt' | 'status'>,
    status: DropStatus = 'in_stock',
  ): Drop {
    const drop: Drop = {
      ...data,
      id: uuid(),
      storeId,
      status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.drops.push(drop);
    const store = state.stores.find((s) => s.id === storeId);
    if (store) store.updatedAt = drop.updatedAt;
    touch();
    return drop;
  },

  updateDrop(id: string, patch: Partial<Drop>): Drop | null {
    const idx = state.drops.findIndex((d) => d.id === id);
    if (idx < 0) return null;
    state.drops[idx] = {
      ...state.drops[idx],
      ...patch,
      id: state.drops[idx].id,
      updatedAt: new Date().toISOString(),
    };
    const store = state.stores.find((s) => s.id === state.drops[idx].storeId);
    if (store) store.updatedAt = state.drops[idx].updatedAt;
    touch();
    return state.drops[idx];
  },

  setDropStatus(id: string, status: DropStatus): Drop | null {
    return memoryStore.updateDrop(id, { status });
  },

  signUp(email: string, password: string): { user: SessionUser } | { error: string } {
    const exists = Object.values(state.users).some(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );
    if (exists) return { error: 'An account with this email already exists.' };
    const id = uuid();
    state.users[id] = { id, email, password };
    touch();
    return { user: { id, email } };
  },

  signIn(email: string, password: string): { token: string; user: SessionUser } | { error: string } {
    const user = Object.values(state.users).find(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );
    if (!user || user.password !== password) {
      return { error: 'Invalid email or password.' };
    }
    const token = uuid();
    state.sessions[token] = user.id;
    touch();
    return { user: { id: user.id, email: user.email }, token };
  },

  sessionUser(token: string | undefined): SessionUser | null {
    if (!token) return null;
    const userId = state.sessions[token];
    if (!userId) return null;
    const u = state.users[userId];
    if (!u) return null;
    return { id: u.id, email: u.email };
  },

  signOut(token: string): void {
    delete state.sessions[token];
    touch();
  },

  addWebhookDelivery(entry: Omit<WebhookDelivery, 'id' | 'createdAt'>): WebhookDelivery {
    const row: WebhookDelivery = {
      ...entry,
      id: uuid(),
      createdAt: new Date().toISOString(),
    };
    state.webhookDeliveries.unshift(row);
    state.webhookDeliveries = state.webhookDeliveries.slice(0, 50);
    touch();
    return row;
  },

  listWebhookDeliveries(storeId: string): WebhookDelivery[] {
    return state.webhookDeliveries.filter((d) => d.storeId === storeId).slice(0, 20);
  },

  /** Demo owner may manage demo store in local mode for judges */
  canManageStore(userId: string | null, store: Store): boolean {
    if (store.isDemo) return true;
    if (!userId) return false;
    return store.ownerId === userId;
  },
};