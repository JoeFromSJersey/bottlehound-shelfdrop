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

  const title = layoutStoreTitle(ctx, store.name, maxTitleWidth);
  const headlineText = posterHeadline();
  const headlineGap = 44;
  const qrGap = 36;
  const logoGap = 28;
  const brandGap = 28;
  const urlGap = 22;
  const footerGap = 40;

  const contentHeight =
    title.blockHeight +
    headlineGap +
    headlineSize +
    qrGap +
    qrSize +
    32 +
    logoGap +
    logoSize +
    brandGap +
    24 +
    urlGap +
    20 +
    footerGap +
    18;

  let y = Math.max(64, (h - contentHeight) / 2);

  ctx.fillStyle = '#11100E';
  ctx.textAlign = 'center';
  ctx.font = `700 ${title.fontSize}px "Libre Baskerville", Georgia, serif`;
  for (const line of title.lines) {
    ctx.fillText(line, w / 2, y + title.fontSize);
    y += title.fontSize * 1.18;
  }

  y += headlineGap - title.fontSize * 0.18;
  ctx.font = `600 ${headlineSize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#3a3228';
  ctx.fillText(headlineText, w / 2, y);

  const qrX = (w - qrSize) / 2;
  const qrY = y + qrGap;
  const border = 6;
  ctx.strokeStyle = '#11100E';
  ctx.lineWidth = border;
  ctx.strokeRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  const logoY = qrY + qrSize + logoGap;
  ctx.drawImage(bearLogo, w / 2 - logoSize / 2, logoY, logoSize, logoSize);

  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#11100E';
  ctx.fillText('Powered by Bottle Hound', w / 2, logoY + logoSize + brandGap);

  const shortUrl = shortShelfHostname(shelfPageUrl);
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#555';
  ctx.fillText(shortUrl, w / 2, logoY + logoSize + brandGap + urlGap + 16);

  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#777';
  ctx.fillText('21+ · Please drink responsibly · In-store information only', w / 2, h - 48);
}