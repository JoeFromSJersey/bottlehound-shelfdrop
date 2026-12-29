/** Parse a dollar string (e.g. "59.99") to integer cents without float drift. */
export function dollarsToCents(input: string): number | null {
  const trimmed = input.trim().replace(/^\$/, '');
  if (!trimmed) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) return null;
  const [whole, frac = ''] = trimmed.split('.');
  const centsPart = (frac + '00').slice(0, 2);
  const dollars = Number(whole);
  const cents = Number(centsPart);
  if (!Number.isFinite(dollars) || !Number.isFinite(cents)) return null;
  return dollars * 100 + cents;
}

export function centsToDollarField(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const dollars = Math.floor(safe / 100);
  const rem = safe % 100;
  return `${dollars}.${rem.toString().padStart(2, '0')}`;
}

export function formatPrice(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(safe / 100);
}