import type { Drop, Store } from '../types';
import { formatShelfPrice, shelfUrl, statusLabel } from './format';

export type CardFormat = 'story' | 'square';

const W = { story: 1080, square: 1080 } as const;
const H = { story: 1920, square: 1080 } as const;

function drawCard(
  ctx: CanvasRenderingContext2D,
  store: Store,
  drop: Drop,
  format: CardFormat,
) {
  const w = W[format];
  const h = H[format];
  const accent = store.accentColor || '#D98A2B';

  ctx.fillStyle = '#11100E';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1B1815');
  grad.addColorStop(1, '#11100E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, w - 96, h - 160);

  ctx.fillStyle = '#F7F3EC';
  ctx.font = '700 52px "Libre Baskerville", Georgia, serif';
  wrapText(ctx, store.name, 88, format === 'story' ? 140 : 120, w - 176, 58);

  ctx.fillStyle = accent;
  ctx.font = '600 36px "DM Sans", sans-serif';
  ctx.fillText('NEW SHELF DROP', 88, format === 'story' ? 280 : 220);

  ctx.fillStyle = '#F7F3EC';
  ctx.font = '700 64px "Libre Baskerville", Georgia, serif';
  wrapText(ctx, drop.bottleName, 88, format === 'story' ? 360 : 300, w - 176, 72);

  ctx.font = '400 40px "DM Sans", sans-serif';
  ctx.fillStyle = '#C4BCB0';
  const meta = `${drop.style} · ${drop.proof} proof · ${drop.ageStatement}`;
  wrapText(ctx, meta, 88, format === 'story' ? 520 : 440, w - 176, 48);

  ctx.fillStyle = '#F2B84B';
  ctx.font = '700 72px "DM Sans", sans-serif';
  ctx.fillText(formatShelfPrice(drop.priceCents), 88, format === 'story' ? 640 : 540);

  const badge = statusLabel(drop.status);
  ctx.fillStyle =
    drop.status === 'in_stock'
      ? '#5CB85C'
      : drop.status === 'low_stock'
        ? '#F0AD4E'
        : '#8A8078';
  ctx.fillRect(88, format === 'story' ? 700 : 590, 280, 56);
  ctx.fillStyle = '#11100E';
  ctx.font = '700 28px "DM Sans", sans-serif';
  ctx.fillText(badge.toUpperCase(), 108, format === 'story' ? 738 : 628);

  ctx.fillStyle = '#C4BCB0';
  ctx.font = '400 32px "DM Sans", sans-serif';
  const url = shelfUrl(store.slug);
  wrapText(ctx, url, 88, format === 'story' ? h - 220 : h - 200, w - 176, 40);

  ctx.fillStyle = '#8A8078';
  ctx.font = '400 26px "DM Sans", sans-serif';
  ctx.fillText('Powered by Bottle Hound · 21+', 88, h - 100);
  ctx.fillText('Please drink responsibly', 88, h - 65);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export function renderSocialCard(
  store: Store,
  drop: Drop,
  format: CardFormat,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W[format];
  canvas.height = H[format];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  drawCard(ctx, store, drop, format);
  return canvas;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}