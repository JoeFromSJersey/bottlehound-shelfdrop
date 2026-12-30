import { describe, expect, it } from 'vitest';
import { validateDropFields, validateSlug } from './validateInput.js';

describe('validateDropFields', () => {
  it('allows null price', () => {
    const v = validateDropFields(
      { bottleName: 'Test', priceCents: null },
      { requireName: true },
    );
    expect(v.priceCents).toBeNull();
  });

  it('rejects negative price', () => {
    try {
      validateDropFields({ bottleName: 'X', priceCents: -1 }, { requireName: true });
      expect.fail('should throw');
    } catch (e) {
      expect(e).toMatchObject({ status: 400 });
    }
  });
});

describe('validateSlug', () => {
  it('normalizes slug', () => {
    expect(validateSlug('My-Store 1')).toBe('my-store-1');
  });
});