import type { ExtractedBottle } from '../types';

export type DropDraft = ExtractedBottle & { priceCents: number | null };

export const EMPTY_DROP_DRAFT: DropDraft = {
  bottleName: '',
  distillery: '',
  style: '',
  proof: '',
  ageStatement: '',
  priceCents: null,
};

export function draftFromExtraction(data: ExtractedBottle): DropDraft {
  return {
    bottleName: data.bottleName ?? '',
    distillery: data.distillery ?? '',
    style: data.style ?? '',
    proof: data.proof ?? '',
    ageStatement: data.ageStatement ?? '',
    priceCents:
      data.priceCents != null && data.priceCents > 0 ? Math.round(data.priceCents) : null,
  };
}