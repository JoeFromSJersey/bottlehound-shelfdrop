import type { Store } from '../types.js';

/** Owner may manage a private store (not demo). */
export function isStoreOwner(userId: string | null, store: Store): boolean {
  if (store.isDemo) return false;
  if (!userId) return false;
  return store.ownerId === userId;
}

/** Anonymous or any visitor may publish on demo shelf only. */
export function canDemoPublishDrop(store: Store): boolean {
  return store.isDemo;
}

/** Anonymous or any visitor may toggle demo stock status. */
export function canDemoToggleDrop(store: Store): boolean {
  return store.isDemo;
}

/** Profile, webhooks, and settings: owner of a private store only. */
export function canEditStoreSettings(userId: string | null, store: Store): boolean {
  return isStoreOwner(userId, store);
}

export function canManagePrivateStoreDrops(userId: string | null, store: Store): boolean {
  return isStoreOwner(userId, store);
}

export function canCreateDrop(userId: string | null, store: Store): boolean {
  if (store.isDemo) return canDemoPublishDrop(store);
  return canManagePrivateStoreDrops(userId, store);
}

export function canChangeDropStatus(userId: string | null, store: Store): boolean {
  if (store.isDemo) return canDemoToggleDrop(store);
  return canManagePrivateStoreDrops(userId, store);
}