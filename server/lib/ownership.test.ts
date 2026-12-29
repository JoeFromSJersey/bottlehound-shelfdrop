import { describe, expect, it } from 'vitest';
import {
  canChangeDropStatus,
  canCreateDrop,
  canDemoPublishDrop,
  canEditStoreSettings,
  isStoreOwner,
} from './ownership.js';
import type { Store } from '../types.js';

const ownerStore: Store = {
  id: 's1',
  ownerId: 'user-a',
  name: 'Test',
  slug: 'test',
  city: '',
  state: '',
  address: '',
  hours: '',
  accentColor: '#000',
  webhookUrl: null,
  webhookSecret: null,
  isDemo: false,
  updatedAt: new Date().toISOString(),
};

const demoStore: Store = { ...ownerStore, isDemo: true, slug: 'pine-barrens-spirits' };

describe('ownership', () => {
  it('allows only the owner on private stores', () => {
    expect(isStoreOwner('user-a', ownerStore)).toBe(true);
    expect(isStoreOwner('user-b', ownerStore)).toBe(false);
    expect(isStoreOwner(null, ownerStore)).toBe(false);
  });

  it('blocks demo settings and webhooks for anonymous users', () => {
    expect(canEditStoreSettings(null, demoStore)).toBe(false);
    expect(canEditStoreSettings('stranger', demoStore)).toBe(false);
    expect(canDemoPublishDrop(demoStore)).toBe(true);
    expect(canCreateDrop(null, demoStore)).toBe(true);
    expect(canChangeDropStatus(null, demoStore)).toBe(true);
  });
});