import { describe, expect, it } from 'vitest';
import { canManageStore } from './ownership.js';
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

describe('canManageStore', () => {
  it('allows the owner on private stores', () => {
    expect(canManageStore('user-a', ownerStore)).toBe(true);
  });

  it('denies other users and anonymous on private stores', () => {
    expect(canManageStore('user-b', ownerStore)).toBe(false);
    expect(canManageStore(null, ownerStore)).toBe(false);
  });

  it('allows anyone on the demo store for judge flows', () => {
    expect(canManageStore(null, demoStore)).toBe(true);
    expect(canManageStore('stranger', demoStore)).toBe(true);
  });
});