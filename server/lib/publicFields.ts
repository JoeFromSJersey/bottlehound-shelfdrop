import type { Drop, Store } from '../types.js';

export type PublicStore = {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  hours: string;
  accentColor: string;
  isDemo: boolean;
  updatedAt: string;
};

export function toPublicStore(store: Store): PublicStore {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    city: store.city,
    state: store.state,
    address: store.address,
    hours: store.hours,
    accentColor: store.accentColor,
    isDemo: store.isDemo,
    updatedAt: store.updatedAt,
  };
}

export type OwnerStore = Store;

export function toOwnerStore(store: Store): OwnerStore {
  return store;
}

export function toPublicDrop(drop: Drop) {
  return {
    id: drop.id,
    bottleName: drop.bottleName,
    distillery: drop.distillery,
    style: drop.style,
    proof: drop.proof,
    ageStatement: drop.ageStatement,
    priceCents: drop.priceCents,
    status: drop.status,
    updatedAt: drop.updatedAt,
  };
}