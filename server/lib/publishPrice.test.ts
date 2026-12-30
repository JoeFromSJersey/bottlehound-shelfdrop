import { describe, expect, it } from 'vitest';
import { normalizePublishPriceCents } from './publishPrice.js';

describe('normalizePublishPriceCents', () => {
  it('accepts positive cents', () => {
    expect(normalizePublishPriceCents(6499)).toBe(6499);
  });

  it('treats missing, zero, and negative as no price', () => {
    expect(normalizePublishPriceCents(undefined)).toBeNull();
    expect(normalizePublishPriceCents(null)).toBeNull();
    expect(normalizePublishPriceCents(0)).toBeNull();
    expect(normalizePublishPriceCents(-1)).toBeNull();
  });
});