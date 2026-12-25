import type { DropStatus } from '../types';

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

export function statusLabel(status: DropStatus): string {
  switch (status) {
    case 'in_stock':
      return 'In Stock';
    case 'low_stock':
      return 'Low Stock';
    case 'sold_out':
      return 'Sold Out';
  }
}

export function shelfUrl(slug: string): string {
  const base =
    import.meta.env.VITE_PUBLIC_SHELF_BASE_URL?.replace(/\/$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://shelfdrop.bottlehoundapp.com');
  return `${base}/s/${slug}`;
}