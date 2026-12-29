import type { Store } from '../types.js';

/** Who may change a store or its drops (enforced in API; Postgres uses service_role). */
export function canManageStore(userId: string | null, store: Store): boolean {
  if (store.isDemo) return true;
  if (!userId) return false;
  return store.ownerId === userId;
}