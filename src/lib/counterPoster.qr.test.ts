import { createCanvas, loadImage } from 'canvas';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { paintCounterPoster, POSTER_HEIGHT, POSTER_WIDTH } from './counterPoster';
import type { Store } from '../types';

const store: Store = {
  id: 'test',
  ownerId: 'o',
  name: 'Pine Barrens Spirits Co.',
  slug: 'pine-barrens-spirits',
  city: 'Medford',
  state: 'NJ',
  address: '',
  hours: '',
  accentColor: '#D98A2B',
  webhookUrl: null,
  webhookSecret: null,
  isDemo: true,
  updatedAt: new Date().toISOString(),
};

describe('counter poster QR', () => {
  it('decodes to the shelf page URL with quiet zone outside QR', async () => {
    const url = 'https://shelfdrop.bottlehoundapp.com/s/pine-barrens-spirits';
    const canvas = createCanvas(POSTER_WIDTH, POSTER_HEIGHT);
    const ctx = canvas.getContext('2d');
    expect(ctx).toBeTruthy();

    const qr = createCanvas(400, 400);
    await QRCode.toCanvas(qr as unknown as HTMLCanvasElement, url, {
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    const bear = await loadImage('public/brand/bottlehound-bear-96.png');
    await paintCounterPoster(
      ctx as unknown as CanvasRenderingContext2D,
      store,
      url,
      qr as unknown as HTMLCanvasElement,
      bear as unknown as CanvasImageSource,
    );

    const imageData = ctx.getImageData(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
    const decoded = jsQR(imageData.data, POSTER_WIDTH, POSTER_HEIGHT);
    expect(decoded?.data).toBe(url);
  });

  it('fits a long store name and still decodes the shelf URL', async () => {
    const longName =
      'Pine Barrens Spirits & Stillhouse Cooperative No. 7';
    const url = 'https://shelfdrop.bottlehoundapp.com/s/long-name-store';
    const canvas = createCanvas(POSTER_WIDTH, POSTER_HEIGHT);
    const ctx = canvas.getContext('2d');
    expect(ctx).toBeTruthy();
    const qr = createCanvas(400, 400);
    await QRCode.toCanvas(qr as unknown as HTMLCanvasElement, url, {
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    const bear = await loadImage('public/brand/bottlehound-bear-96.png');
    await paintCounterPoster(
      ctx as unknown as CanvasRenderingContext2D,
      { ...store, name: longName },
      url,
      qr as unknown as HTMLCanvasElement,
      bear as unknown as CanvasImageSource,
    );
    const imageData = ctx.getImageData(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
    const decoded = jsQR(imageData.data, POSTER_WIDTH, POSTER_HEIGHT);
    expect(decoded?.data).toBe(url);
  });

  it('decodes shelf URL for short, default, and long store names', async () => {
    const names = [
      'Oak & Still',
      'Pine Barrens Spirits Co.',
      'Pine Barrens Spirits & Stillhouse Cooperative No. 7',
    ];
    const url = 'https://shelfdrop.bottlehoundapp.com/s/pine-barrens-spirits';
  const bear = await loadImage('public/brand/bottlehound-bear-96.png');
    for (const name of names) {
      const canvas = createCanvas(POSTER_WIDTH, POSTER_HEIGHT);
      const ctx = canvas.getContext('2d');
      const qr = createCanvas(400, 400);
      await QRCode.toCanvas(qr as unknown as HTMLCanvasElement, url, {
        width: 400,
        margin: 2,
        errorCorrectionLevel: 'M',
      });
      await paintCounterPoster(
        ctx as unknown as CanvasRenderingContext2D,
        { ...store, name },
        url,
        qr as unknown as HTMLCanvasElement,
        bear as unknown as CanvasImageSource,
      );
      const imageData = ctx.getImageData(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
      expect(jsQR(imageData.data, POSTER_WIDTH, POSTER_HEIGHT)?.data).toBe(url);
    }
  });
});