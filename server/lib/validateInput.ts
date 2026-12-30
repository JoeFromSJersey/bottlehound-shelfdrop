import { normalizePublishPriceCents } from './publishPrice.js';
import type { DropStatus } from '../types.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const LIMITS = {
  bottleName: 120,
  distillery: 120,
  style: 80,
  proof: 32,
  ageStatement: 40,
  storeName: 120,
  city: 80,
  state: 8,
  address: 200,
  hours: 200,
  accentColor: 32,
  slug: 64,
} as const;

const DROP_STATUSES: DropStatus[] = ['in_stock', 'low_stock', 'sold_out'];

function bad(message: string, code = 'invalid_input'): never {
  throw Object.assign(new Error(message), { status: 400, code });
}

export function validateSlug(slug: string): string {
  const s = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!s || s.length > LIMITS.slug) bad('Store URL slug must be lowercase letters, numbers, and hyphens.');
  if (!SLUG_RE.test(s)) bad('Store URL slug format is invalid.');
  return s;
}

export function validateStoreCreate(body: {
  name?: string;
  slug?: string;
  city?: string;
  state?: string;
  address?: string;
  hours?: string;
  accentColor?: string;
}): {
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  hours: string;
  accentColor: string;
} {
  const name = body.name?.trim() ?? '';
  if (!name || name.length > LIMITS.storeName) bad('Store name is required and must be under 120 characters.');
  const slug = validateSlug(body.slug ?? '');
  return {
    name,
    slug,
    city: trimField(body.city, LIMITS.city, 'City'),
    state: trimField(body.state, LIMITS.state, 'State').toUpperCase(),
    address: trimField(body.address, LIMITS.address, 'Address'),
    hours: trimField(body.hours, LIMITS.hours, 'Hours'),
    accentColor: body.accentColor?.trim() || '#D98A2B',
  };
}

function trimField(val: string | undefined, max: number, label: string): string {
  const s = (val ?? '').trim();
  if (s.length > max) bad(`${label} is too long (max ${max} characters).`);
  return s;
}

export function validateStorePatch(patch: {
  name?: string;
  city?: string;
  state?: string;
  address?: string;
  hours?: string;
  accentColor?: string;
}): typeof patch {
  if (patch.name !== undefined) {
    const n = patch.name.trim();
    if (!n || n.length > LIMITS.storeName) bad('Store name must be between 1 and 120 characters.');
    patch.name = n;
  }
  if (patch.city !== undefined) patch.city = trimField(patch.city, LIMITS.city, 'City');
  if (patch.state !== undefined) patch.state = trimField(patch.state, LIMITS.state, 'State').toUpperCase();
  if (patch.address !== undefined) patch.address = trimField(patch.address, LIMITS.address, 'Address');
  if (patch.hours !== undefined) patch.hours = trimField(patch.hours, LIMITS.hours, 'Hours');
  if (patch.accentColor !== undefined) {
    const c = patch.accentColor.trim();
    if (c.length > LIMITS.accentColor) bad('Accent color value is too long.');
    patch.accentColor = c;
  }
  return patch;
}

export function validateDropFields(body: {
  bottleName?: string;
  distillery?: string;
  style?: string;
  proof?: string;
  ageStatement?: string;
  priceCents?: number | null | string;
  status?: string;
}, opts: { requireName: boolean }): {
  bottleName: string;
  distillery: string;
  style: string;
  proof: string;
  ageStatement: string;
  priceCents: number | null;
  status?: DropStatus;
} {
  const bottleName = (body.bottleName ?? '').trim();
  if (opts.requireName && !bottleName) bad('Bottle name is required.');
  if (bottleName.length > LIMITS.bottleName) bad('Bottle name is too long.');

  const distillery = trimField(body.distillery, LIMITS.distillery, 'Distillery');
  const style = trimField(body.style, LIMITS.style, 'Style');
  const proof = trimField(body.proof, LIMITS.proof, 'Proof');
  const ageStatement = trimField(body.ageStatement, LIMITS.ageStatement, 'Age statement');

  let priceCents: number | null = null;
  if (body.priceCents !== undefined && body.priceCents !== null && body.priceCents !== '') {
    const n =
      typeof body.priceCents === 'number' ? body.priceCents : Number(body.priceCents);
    if (!Number.isFinite(n)) bad('Price must be a number or left blank.');
    if (n < 0) bad('Price cannot be negative.');
    if (n > 1_000_000) bad('Price is too large.');
    priceCents = normalizePublishPriceCents(n);
  } else if (body.priceCents === null || body.priceCents === '') {
    priceCents = null;
  }

  let status: DropStatus | undefined;
  if (body.status !== undefined) {
    if (!DROP_STATUSES.includes(body.status as DropStatus)) bad('Invalid stock status.');
    status = body.status as DropStatus;
  }

  return { bottleName, distillery, style, proof, ageStatement, priceCents, status };
}