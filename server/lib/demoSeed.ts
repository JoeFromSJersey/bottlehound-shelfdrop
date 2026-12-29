import { v4 as uuid } from 'uuid';
import type { Drop, Store } from '../types.js';

export const DEMO_STORE_ID = 'demo-pine-barrens-spirits';
/** Stable UUID used in Postgres for the demo shelf. */
export const DEMO_STORE_UUID = 'a1111111-1111-4111-8111-111111111111';
export const DEMO_OWNER_ID = 'demo-owner';
export const DEMO_SLUG = 'pine-barrens-spirits';

export const DEMO_DROP_IDS = [
  'b1111111-1111-4111-8111-111111111101',
  'b1111111-1111-4111-8111-111111111102',
  'b1111111-1111-4111-8111-111111111103',
  'b1111111-1111-4111-8111-111111111104',
  'b1111111-1111-4111-8111-111111111105',
  'b1111111-1111-4111-8111-111111111106',
] as const;

const now = () => new Date().toISOString();

export function createDemoStore(): Store {
  return {
    id: DEMO_STORE_ID,
    ownerId: DEMO_OWNER_ID,
    name: 'Pine Barrens Spirits Co.',
    slug: DEMO_SLUG,
    city: 'Medford',
    state: 'NJ',
    address: '12 Oak Lane, Medford, NJ 08055',
    hours: 'Mon-Sat 10am-8pm · Sun 11am-6pm',
    accentColor: '#D98A2B',
    webhookUrl: null,
    webhookSecret: null,
    isDemo: true,
    updatedAt: now(),
  };
}

export function createDemoDrops(storeId: string): Drop[] {
  const base = now();
  const items = [
    {
      bottleName: 'Pine Barrens Single Barrel Bourbon',
      distillery: 'Pine Barrens Distilling',
      style: 'Bourbon',
      proof: '96.4',
      ageStatement: '6 Year',
      priceCents: 6499,
      status: 'in_stock' as const,
    },
    {
      bottleName: 'South Jersey Rye Reserve 8 Yr',
      distillery: 'Coastal Stillworks',
      style: 'Rye',
      proof: '94',
      ageStatement: '8 Year',
      priceCents: 7299,
      status: 'in_stock' as const,
    },
    {
      bottleName: 'Copper Still Cask Strength',
      distillery: 'Iron Forge Spirits',
      style: 'Bourbon',
      proof: '118.2',
      ageStatement: 'NAS',
      priceCents: 8999,
      status: 'low_stock' as const,
    },
    {
      bottleName: 'Delaware Valley Wheated Bourbon',
      distillery: 'Valley Creek Mash Co.',
      style: 'Wheated Bourbon',
      proof: '90',
      ageStatement: '5 Year',
      priceCents: 5499,
      status: 'low_stock' as const,
    },
    {
      bottleName: 'Cedar Creek Bottled-in-Bond',
      distillery: 'Cedar Creek Distillery',
      style: 'Bottled-in-Bond Bourbon',
      proof: '100',
      ageStatement: '4 Year',
      priceCents: 4299,
      status: 'sold_out' as const,
    },
    {
      bottleName: 'Pinelands Peated Single Malt',
      distillery: 'Barrens Smokehouse',
      style: 'Single Malt',
      proof: '92',
      ageStatement: '3 Year',
      priceCents: 7999,
      status: 'in_stock' as const,
    },
  ];

  return items.map((d, i) => ({
    id:
      storeId === DEMO_STORE_UUID || storeId === DEMO_STORE_ID
        ? DEMO_DROP_IDS[i]
        : uuid(),
    storeId,
    ...d,
    createdAt: base,
    updatedAt: base,
  }));
}

export function createPostgresDemoStore(): Store {
  return { ...createDemoStore(), id: DEMO_STORE_UUID };
}