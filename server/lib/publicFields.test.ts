import { describe, expect, it } from 'vitest';
import { toPublicStore } from './publicFields.js';
import type { Store } from '../types.js';

describe('toPublicStore', () => {
  it('omits owner and webhook secrets from public shelf responses', () => {
    const store: Store = {
      id: 'id',
      ownerId: 'owner-1',
      name: 'Hidden Valley',
      slug: 'hidden',
      city: 'X',
      state: 'NJ',
      address: '1 Main',
      hours: '9-5',
      accentColor: '#000',
      webhookUrl: 'https://example.com/hook',
      webhookSecret: 'top-secret',
      isDemo: false,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const pub = toPublicStore(store);
    expect(pub).not.toHaveProperty('ownerId');
    expect(pub).not.toHaveProperty('webhookUrl');
    expect(pub).not.toHaveProperty('webhookSecret');
    expect(pub.slug).toBe('hidden');
  });
});