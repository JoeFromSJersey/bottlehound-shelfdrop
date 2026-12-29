import type { ExtractedBottle } from '../types.js';

const ABBREVIATIONS = new Set([
  'nas',
  'ob',
  'bp',
  'bib',
  'cask',
  'abv',
  'usa',
  'nj',
  'ny',
  'co',
  'inc',
  'llc',
]);

function titleCaseWord(word: string): string {
  const lower = word.toLowerCase();
  if (ABBREVIATIONS.has(lower)) return lower.toUpperCase();
  if (/^\d/.test(word)) return word;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function titleCaseLabel(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  if (trimmed !== trimmed.toUpperCase()) return trimmed;
  return trimmed
    .split(/\s+/)
    .map((word) =>
      word
        .split(/(-|')/)
        .map((part, i) => (i % 2 === 1 ? part : titleCaseWord(part)))
        .join(''),
    )
    .join(' ');
}

export function normalizeProof(raw: string | number | undefined | null): string {
  if (raw == null) return '';
  const text = String(raw);
  const match = text.match(/(\d+(?:\.\d+)?)/);
  return match ? match[1] : text.trim();
}

function titleCaseWords(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((w) => titleCaseWord(w))
    .join(' ');
}

export function normalizeExtracted(bottle: ExtractedBottle): ExtractedBottle {
  return {
    bottleName: titleCaseLabel(bottle.bottleName),
    distillery: titleCaseLabel(bottle.distillery),
    style: titleCaseLabel(bottle.style) || titleCaseWords(bottle.style),
    proof: normalizeProof(bottle.proof),
    ageStatement: bottle.ageStatement?.trim() ? bottle.ageStatement.trim() : 'NAS',
    priceCents:
      bottle.priceCents != null && bottle.priceCents > 0 ? Math.round(bottle.priceCents) : null,
  };
}