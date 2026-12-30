import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage } from 'canvas';

const input = 'public/samples/sample-quillmarsh.jpg';
const out = '/opt/cursor/artifacts/quillmarsh-no-price-crop.jpg';
const img = await loadImage(readFileSync(input));
const h = Math.floor(img.height * 0.73);
const canvas = createCanvas(img.width, h);
const ctx = canvas.getContext('2d');
ctx.drawImage(img, 0, 0, img.width, h, 0, 0, img.width, h);
writeFileSync(out, canvas.toBuffer('image/jpeg'));
console.log('wrote', out, canvas.width, canvas.height);