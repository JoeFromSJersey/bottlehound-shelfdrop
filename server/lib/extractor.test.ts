import { describe, expect, it } from 'vitest';
import { mockExtractFromImage } from './extractor.js';

describe('mockExtractFromImage', () => {
  it('returns deterministic fictional bottle fields', () => {
    const buf = Buffer.from('test-image-bytes');
    const a = mockExtractFromImage(buf, 'shelf.jpg');
    const b = mockExtractFromImage(buf, 'shelf.jpg');
    expect(a).toEqual(b);
    expect(a.bottleName.length).toBeGreaterThan(3);
    expect(a.distillery).not.toMatch(/buffalo|blanton|pappy|weller/i);
    expect(a.priceCents).toBeGreaterThan(0);
  });
});