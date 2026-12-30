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

export type TitleLayout = { fontSize: number; lines: string[]; blockHeight: number };

export function layoutStoreTitle(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
): TitleLayout {
  const sizes = [72, 64, 56, 48, 42];
  for (const fontSize of sizes) {
    ctx.font = `700 ${fontSize}px "Libre Baskerville", Georgia, serif`;
    if (ctx.measureText(name).width <= maxWidth) {
      return { fontSize, lines: [name], blockHeight: fontSize * 1.15 };
    }
  }
  const fontSize = 48;
  ctx.font = `700 ${fontSize}px "Libre Baskerville", Georgia, serif`;
  const lines = balancedWrap(ctx, name, maxWidth);
  return { fontSize, lines, blockHeight: lines.length * fontSize * 1.18 };
}

function balancedWrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];
  let best: string[] = [text];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const last = lines[lines.length - 1];
    if (last.length <= 4 && words.length > 2) continue;
    const w0 = ctx.measureText(lines[0]).width;
    const w1 = ctx.measureText(lines[1]).width;
    if (w0 > max || w1 > max) continue;
    const score = Math.abs(w0 - w1) + (last.length < 6 ? 100 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = lines;
    }
  }
  if (best.length === 1 && words.length >= 3) {
    const mid = Math.ceil(words.length / 2);
    const lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    if (
      ctx.measureText(lines[0]).width <= max &&
      ctx.measureText(lines[1]).width <= max &&
      lines[1].length > 4
    ) {
      return lines;
    }
  }
  return best;
}

/** Split extra vertical space across gaps (weights sum to 1). */
export function distributeVerticalGaps(
  extraSpace: number,
  weights: number[],
): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => (extraSpace * w) / sum);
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

  const qrSize = 340;
  const logoSize = 148;
  const headlineSize = 28;
  const maxTitleWidth = w - 72;
  const qrBorderPad = 16;
  const qrFrame = qrSize + qrBorderPad * 2;

  const title = layoutStoreTitle(ctx, store.name, maxTitleWidth);
  const headlineText = posterHeadline();
  const brandLineH = 22;
  const urlLineH = 20;
  const brandBlockH = brandLineH + 28 + urlLineH;

  const topMargin = 64;
  const footerTextY = h - 48;
  const footerReserve = h - footerTextY + 20;

  const blockHeights = [title.blockHeight, headlineSize, qrFrame, logoSize, brandBlockH];
  const blockSum = blockHeights.reduce((a, b) => a + b, 0);
  const gapWeights = [1, 1.35, 1.55, 1.25, 1.05];
  const minGap = 24;
  const minGapsTotal = minGap * gapWeights.length;
  const available = h - topMargin - footerReserve - blockSum;
  const extra = Math.max(0, available - minGapsTotal);
  const gaps = distributeVerticalGaps(extra, gapWeights).map((g) => g + minGap);

  let y = topMargin;

  ctx.fillStyle = '#11100E';
  ctx.textAlign = 'center';
  ctx.font = `700 ${title.fontSize}px "Libre Baskerville", Georgia, serif`;
  for (const line of title.lines) {
    ctx.fillText(line, w / 2, y + title.fontSize);
    y += title.fontSize * 1.18;
  }
  const titleEnd = y;
  y = titleEnd + gaps[0];

  ctx.font = `600 ${headlineSize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#3a3228';
  ctx.fillText(headlineText, w / 2, y + headlineSize * 0.85);
  y += headlineSize + gaps[1];

  const qrX = (w - qrSize) / 2;
  const qrY = y + qrBorderPad;
  const border = 6;
  ctx.strokeStyle = '#11100E';
  ctx.lineWidth = border;
  ctx.strokeRect(qrX - qrBorderPad, y, qrFrame, qrFrame);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
  y += qrFrame + gaps[2];

  ctx.drawImage(bearLogo, w / 2 - logoSize / 2, y, logoSize, logoSize);
  y += logoSize + gaps[3];

  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#11100E';
  ctx.fillText('Powered by Bottle Hound', w / 2, y + brandLineH);

  const shortUrl = shortShelfHostname(shelfPageUrl);
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#555';
  ctx.fillText(shortUrl, w / 2, y + brandLineH + 28 + urlLineH * 0.75);

  y += brandBlockH + gaps[4];

  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#777';
  ctx.fillText('21+ · Please drink responsibly · In-store information only', w / 2, footerTextY);
}