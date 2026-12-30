import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { v4 as uuid } from 'uuid';
import type { Drop, DropStatus, Store, WebhookDelivery } from '../types.js';
import {
  createDemoDrops,
  createPostgresDemoStore,
  DEMO_SLUG,
  DEMO_STORE_UUID,
} from '../lib/demoSeed.js';

type RowStore = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  hours: string;
  accent_color: string;
  webhook_url: string | null;
  webhook_secret: string | null;
  is_demo: boolean;
  updated_at: string;
};

type RowDrop = {
  id: string;
  store_id: string;
  bottle_name: string;
  distillery: string;
  style: string;
  proof: string;
  age_statement: string;
  price_cents: number | null;
  status: DropStatus;
  created_at: string;
  updated_at: string;
};

type RowWebhook = {
  id: string;
  store_id: string;
  event: string;
  payload: Record<string, unknown>;
  success: boolean;
  status_code: number | null;
  response_body: string;
  created_at: string;
};

function admin() {
  return createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}

function mapStore(row: RowStore): Store {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    city: row.city,
    state: row.state,
    address: row.address,
    hours: row.hours,
    accentColor: row.accent_color,
    webhookUrl: row.webhook_url,
    webhookSecret: row.webhook_secret,
    isDemo: row.is_demo,
    updatedAt: row.updated_at,
  };
}

function mapDrop(row: RowDrop): Drop {
  return {
    id: row.id,
    storeId: row.store_id,
    bottleName: row.bottle_name,
    distillery: row.distillery,
    style: row.style,
    proof: row.proof,
    ageStatement: row.age_statement,
    priceCents: row.price_cents,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

let initDone: Promise<void> | null = null;

export async function ensurePostgresReady(): Promise<void> {
  if (!initDone) {
    initDone = (async () => {
      const demo = createPostgresDemoStore();
      const { error } = await admin()
        .from('stores')
        .upsert(
          {
            id: demo.id,
            owner_id: demo.ownerId,
            name: demo.name,
            slug: demo.slug,
            city: demo.city,
            state: demo.state,
            address: demo.address,
            hours: demo.hours,
            accent_color: demo.accentColor,
            is_demo: true,
          },
          { onConflict: 'slug' },
        );
      if (error) console.error('[postgres] demo store upsert:', error.message);

      const { data: existingDrops } = await admin()
        .from('drops')
        .select('id')
        .eq('store_id', DEMO_STORE_UUID)
        .limit(1);
      if (!existingDrops?.length) {
        const rows = createDemoDrops(DEMO_STORE_UUID).map((d) => ({
          id: d.id,
          store_id: d.storeId,
          bottle_name: d.bottleName,
          distillery: d.distillery,
          style: d.style,
          proof: d.proof,
          age_statement: d.ageStatement,
          price_cents: d.priceCents,
          status: d.status,
        }));
        const ins = await admin().from('drops').insert(rows);
        if (ins.error) console.error('[postgres] demo drops insert:', ins.error.message);
      }
    })();
  }
  await initDone;
}

export const postgresShelfStore = {
  async resetDemoDrops(): Promise<void> {
    await admin().from('drops').delete().eq('store_id', DEMO_STORE_UUID);
    const rows = createDemoDrops(DEMO_STORE_UUID).map((d) => ({
      id: d.id,
      store_id: d.storeId,
      bottle_name: d.bottleName,
      distillery: d.distillery,
      style: d.style,
      proof: d.proof,
      age_statement: d.ageStatement,
      price_cents: d.priceCents,
      status: d.status,
    }));
    const { error } = await admin().from('drops').insert(rows);
    if (error) throw new Error(error.message);
    await admin()
      .from('stores')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', DEMO_STORE_UUID);
  },

  async getStoreBySlug(slug: string): Promise<Store | undefined> {
    const { data, error } = await admin().from('stores').select('*').eq('slug', slug).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapStore(data as RowStore) : undefined;
  },

  async getStoreById(id: string): Promise<Store | undefined> {
    const { data, error } = await admin().from('stores').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapStore(data as RowStore) : undefined;
  },

  async listStoresForOwner(ownerId: string): Promise<Store[]> {
    const { data, error } = await admin()
      .from('stores')
      .select('*')
      .eq('owner_id', ownerId)
      .eq('is_demo', false);
    if (error) throw new Error(error.message);
    return (data as RowStore[]).map(mapStore);
  },

  async createStore(input: Omit<Store, 'id' | 'updatedAt' | 'isDemo'>): Promise<Store> {
    const id = uuid();
    const updatedAt = new Date().toISOString();
    const row = {
      id,
      owner_id: input.ownerId,
      name: input.name,
      slug: input.slug,
      city: input.city,
      state: input.state,
      address: input.address,
      hours: input.hours,
      accent_color: input.accentColor,
      webhook_url: input.webhookUrl,
      webhook_secret: input.webhookSecret,
      is_demo: false,
      updated_at: updatedAt,
    };
    const { data, error } = await admin().from('stores').insert(row).select().single();
    if (error) throw new Error(error.message);
    return mapStore(data as RowStore);
  },

  async updateStore(id: string, patch: Partial<Store>): Promise<Store | null> {
    const existing = await postgresShelfStore.getStoreById(id);
    if (!existing) return null;
    const row: Partial<RowStore> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.city !== undefined) row.city = patch.city;
    if (patch.state !== undefined) row.state = patch.state;
    if (patch.address !== undefined) row.address = patch.address;
    if (patch.hours !== undefined) row.hours = patch.hours;
    if (patch.accentColor !== undefined) row.accent_color = patch.accentColor;
    if (patch.webhookUrl !== undefined) row.webhook_url = patch.webhookUrl;
    if (patch.webhookSecret !== undefined) row.webhook_secret = patch.webhookSecret;
    const { data, error } = await admin()
      .from('stores')
      .update(row)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapStore(data as RowStore);
  },

  async listDropsForStore(storeId: string): Promise<Drop[]> {
    const { data, error } = await admin()
      .from('drops')
      .select('*')
      .eq('store_id', storeId)
      .order('bottle_name');
    if (error) throw new Error(error.message);
    return (data as RowDrop[]).map(mapDrop);
  },

  async getDrop(id: string): Promise<Drop | undefined> {
    const { data, error } = await admin().from('drops').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapDrop(data as RowDrop) : undefined;
  },

  async createDrop(
    storeId: string,
    data: Omit<Drop, 'id' | 'storeId' | 'createdAt' | 'updatedAt' | 'status'>,
    status: DropStatus = 'in_stock',
  ): Promise<Drop> {
    const id = uuid();
    const now = new Date().toISOString();
    const row = {
      id,
      store_id: storeId,
      bottle_name: data.bottleName,
      distillery: data.distillery,
      style: data.style,
      proof: data.proof,
      age_statement: data.ageStatement,
      price_cents: data.priceCents,
      status,
      created_at: now,
      updated_at: now,
    };
    const { data: inserted, error } = await admin().from('drops').insert(row).select().single();
    if (error) throw new Error(error.message);
    await admin().from('stores').update({ updated_at: now }).eq('id', storeId);
    return mapDrop(inserted as RowDrop);
  },

  async updateDrop(id: string, patch: Partial<Drop>): Promise<Drop | null> {
    const existing = await postgresShelfStore.getDrop(id);
    if (!existing) return null;
    const row: Partial<RowDrop> = { updated_at: new Date().toISOString() };
    if (patch.bottleName !== undefined) row.bottle_name = patch.bottleName;
    if (patch.distillery !== undefined) row.distillery = patch.distillery;
    if (patch.style !== undefined) row.style = patch.style;
    if (patch.proof !== undefined) row.proof = patch.proof;
    if (patch.ageStatement !== undefined) row.age_statement = patch.ageStatement;
    if (patch.priceCents !== undefined) row.price_cents = patch.priceCents;
    if (patch.status !== undefined) row.status = patch.status;
    const { data, error } = await admin()
      .from('drops')
      .update(row)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await admin()
      .from('stores')
      .update({ updated_at: row.updated_at })
      .eq('id', existing.storeId);
    return mapDrop(data as RowDrop);
  },

  async setDropStatus(id: string, status: DropStatus): Promise<Drop | null> {
    return postgresShelfStore.updateDrop(id, { status });
  },

  async deleteDrop(id: string): Promise<boolean> {
    const existing = await postgresShelfStore.getDrop(id);
    if (!existing) return false;
    const { error } = await admin().from('drops').delete().eq('id', id);
    if (error) throw new Error(error.message);
    const now = new Date().toISOString();
    await admin().from('stores').update({ updated_at: now }).eq('id', existing.storeId);
    return true;
  },

  async addWebhookDelivery(
    entry: Omit<WebhookDelivery, 'id' | 'createdAt'>,
  ): Promise<WebhookDelivery> {
    const id = uuid();
    const createdAt = new Date().toISOString();
    const row = {
      id,
      store_id: entry.storeId,
      event: entry.event,
      payload: entry.payload,
      success: entry.success,
      status_code: entry.statusCode,
      response_body: entry.responseBody,
      created_at: createdAt,
    };
    const { error } = await admin().from('webhook_deliveries').insert(row);
    if (error) console.error('[postgres] webhook delivery:', error.message);
    return { ...entry, id, createdAt };
  },

  async listWebhookDeliveries(storeId: string): Promise<WebhookDelivery[]> {
    const { data, error } = await admin()
      .from('webhook_deliveries')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return (data as RowWebhook[]).map((r) => ({
      id: r.id,
      storeId: r.store_id,
      event: r.event,
      payload: r.payload,
      success: r.success,
      statusCode: r.status_code,
      responseBody: r.response_body,
      createdAt: r.created_at,
    }));
  },
};

export async function isPostgresShelfEnabled(): Promise<boolean> {
  if (!process.env.AMPLIFY_BACKEND_URL) return false;
  try {
    const { error } = await admin().from('stores').select('id').limit(1);
    if (error) {
      console.error('[postgres] probe failed:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[postgres] unavailable:', e);
    return false;
  }
}