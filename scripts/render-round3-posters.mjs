import { createCanvas, loadImage } from 'canvas';
import QRCode from 'qrcode';
import { writeFileSync } from 'node:fs';

const { paintCounterPoster, POSTER_WIDTH, POSTER_HEIGHT } = await import(
  '../src/lib/counterPoster.ts'
);

const names = [
  ['short', 'Oak & Still'],
  ['pine', 'Pine Barrens Spirits Co.'],
  ['long', 'Pine Barrens Spirits & Stillhouse Cooperative No. 7'],
];
const url = 'https://preview-kuwd--shelfdrop.amplify.app/s/pine-barrens-spirits';
const bear = await loadImage('public/brand/bottlehound-bear-96.png');
const storeBase = {
  id: 'demo',
  ownerId: 'x',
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

for (const [tag, name] of names) {
  const canvas = createCanvas(POSTER_WIDTH, POSTER_HEIGHT);
  const ctx = canvas.getContext('2d');
  const qr = createCanvas(400, 400);
  await QRCode.toCanvas(qr, url, { width: 400, margin: 2, errorCorrectionLevel: 'M' });
  await paintCounterPoster(ctx, { ...storeBase, name }, url, qr, bear);
  const path = `/opt/cursor/artifacts/round3-poster-${tag}.png`;
  writeFileSync(path, canvas.toBuffer('image/png'));
  console.log('saved', path);
}