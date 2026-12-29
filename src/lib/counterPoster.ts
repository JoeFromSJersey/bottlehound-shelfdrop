import type { Store } from '../types';

/** US Letter at 96 DPI for crisp print. */
export const POSTER_WIDTH = 816;
export const POSTER_HEIGHT = 1056;

export function shortShelfHostname(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export function posterHeadline(): string {
  return "Scan for today's whiskey shelf";
}

export async function paintCounterPoster(
  ctx: CanvasRenderingContext2D,
  store: Store,
  shelfPageUrl: string,
  qrCanvas: HTMLCanvasElement,
  bearLogo: CanvasImageSource,
): Promise<void> {
  const w = POSTER_WIDTH;
  const h = POSTER_HEIGHT;

  ctx.fillStyle = '#F7F3EC';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#11100E';
  ctx.textAlign = 'center';
  ctx.font = '700 64px "Libre Baskerville", Georgia, serif';
  wrapCenter(ctx, store.name, w / 2, 96, w - 64, 68);

  ctx.font = '600 26px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#3a3228';
  ctx.fillText(posterHeadline(), w / 2, 196);

  const qrSize = 340;
  const qrX = (w - qrSize) / 2;
  const qrY = 228;
  const border = 6;
  ctx.strokeStyle = '#11100E';
  ctx.lineWidth = border;
  ctx.strokeRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  const logoSize = 112;
  const logoY = qrY + qrSize + 40;
  ctx.drawImage(bearLogo, w / 2 - logoSize / 2, logoY, logoSize, logoSize);

  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#11100E';
  ctx.fillText('Powered by Bottle Hound', w / 2, logoY + logoSize + 32);

  const shortUrl = shortShelfHostname(shelfPageUrl);
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#555';
  ctx.fillText(shortUrl, w / 2, logoY + logoSize + 64);

  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#777';
  ctx.fillText('21+ · Please drink responsibly · In-store information only', w / 2, h - 48);
}

function wrapCenter(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
  lh: number,
) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width > max && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lh;
    } else line = t;
  }
  if (line) ctx.fillText(line, x, cy);
}