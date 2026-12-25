import type { Drop, Store, PublicStoreFeed } from '../types.js';

export function toPublicFeed(store: Store, drops: Drop[]): PublicStoreFeed {
  const updatedAt = drops.reduce(
    (latest, d) => (d.updatedAt > latest ? d.updatedAt : latest),
    store.updatedAt,
  );
  return {
    name: store.name,
    slug: store.slug,
    city: store.city,
    state: store.state,
    updatedAt,
    drops: drops.map((d) => ({
      id: d.id,
      bottleName: d.bottleName,
      distillery: d.distillery,
      style: d.style,
      proof: d.proof,
      ageStatement: d.ageStatement,
      priceCents: d.priceCents,
      status: d.status,
      updatedAt: d.updatedAt,
    })),
  };
}