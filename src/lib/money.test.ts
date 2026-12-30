import { describe, expect, it } from 'vitest';
import { centsToDollarField, dollarsToCents, formatPrice, formatShelfPrice } from './money';

describe('money', () => {
  it('parses dollar strings to cents without float error', () => {
    expect(dollarsToCents('59.99')).toBe(5999);
    expect(dollarsToCents('64.99')).toBe(6499);
    expect(dollarsToCents('48.99')).toBe(4899);
    expect(dollarsToCents('0.01')).toBe(1);
    expect(dollarsToCents('100')).toBe(10000);
  });

  it('rejects invalid price input', () => {
    expect(dollarsToCents('')).toBeNull();
    expect(dollarsToCents('12.999')).toBeNull();
    expect(dollarsToCents('abc')).toBeNull();
  });

  it('round-trips field display', () => {
    expect(centsToDollarField(5999)).toBe('59.99');
    expect(centsToDollarField(6499)).toBe('64.99');
  });

  it('formats currency for display', () => {
    expect(formatPrice(6499)).toBe('$64.99');
  });

  it('shows empty field and in-store label without $0.00', () => {
    expect(centsToDollarField(null)).toBe('');
    expect(formatShelfPrice(null)).toBe('Price in store');
    expect(formatShelfPrice(0)).toBe('Price in store');
  });
});