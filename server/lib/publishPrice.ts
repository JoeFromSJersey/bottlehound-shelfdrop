/** Label shown when no shelf price is set (null in API/DB). */
export const PRICE_IN_STORE_LABEL = 'Price in store';

/** Normalize owner-submitted price: null/omit/zero/invalid → no shelf price. */
export function normalizePublishPriceCents(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const cents = Math.round(raw);
  if (cents <= 0) return null;
  return cents;
}