import { describe, expect, it } from 'vitest';
import { draftFromExtraction, EMPTY_DROP_DRAFT } from './dropDraft';

describe('dropDraft', () => {
  it('starts with empty price and no style defaults', () => {
    expect(EMPTY_DROP_DRAFT.priceCents).toBeNull();
    expect(EMPTY_DROP_DRAFT.style).toBe('');
    expect(EMPTY_DROP_DRAFT.ageStatement).toBe('');
  });

  it('maps extraction without inventing a price', () => {
    expect(
      draftFromExtraction({
        bottleName: 'Quillmarsh',
        distillery: 'Quillmarsh',
        style: 'Bourbon',
        proof: '108',
        ageStatement: 'NAS',
        priceCents: null,
      }).priceCents,
    ).toBeNull();
    expect(
      draftFromExtraction({
        bottleName: 'A',
        distillery: 'A',
        style: '',
        proof: '',
        ageStatement: '',
        priceCents: 4899,
      }).priceCents,
    ).toBe(4899);
  });
});