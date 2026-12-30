import { describe, expect, it } from 'vitest';
import { normalizeExtracted, normalizeProof, titleCaseLabel } from './extractNormalize.js';

describe('extractNormalize', () => {
  it('strips PROOF from proof values', () => {
    expect(normalizeProof('96 PROOF')).toBe('96');
    expect(normalizeProof(108)).toBe('108');
  });

  it('title-cases all-caps bottle names', () => {
    expect(titleCaseLabel('TALLOW FERN')).toBe('Tallow Fern');
  });

  it('keeps null price when absent', () => {
    const out = normalizeExtracted({
      bottleName: 'Quillmarsh Single Barrel Bourbon',
      distillery: 'Quillmarsh',
      style: 'Bourbon',
      proof: '108',
      ageStatement: 'NAS',
      priceCents: null,
    });
    expect(out.priceCents).toBeNull();
  });
});