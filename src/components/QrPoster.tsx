import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { Store } from '../types';
import { shelfUrl } from '../lib/format';

interface Props {
  store: Store;
}

export function QrPoster({ store }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [svg, setSvg] = useState('');

  useEffect(() => {
    const url = shelfUrl(store.slug);
    void QRCode.toString(url, { type: 'svg', margin: 2, width: 280 }).then(setSvg);

    void (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = 816;
      const h = 1056;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#F7F3EC';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#11100E';
      ctx.font = '700 42px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(store.name, w / 2, 72);

      ctx.font = '400 22px sans-serif';
      ctx.fillStyle = '#3a3228';
      wrapCenter(ctx, 'Scan to see what\'s on our whiskey shelf right now', w / 2, 112, w - 100, 28);

      const qr = document.createElement('canvas');
      await QRCode.toCanvas(qr, url, { width: 360, margin: 2 });
      ctx.drawImage(qr, (w - 360) / 2, 160, 360, 360);

      ctx.fillStyle = '#11100E';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('In-store availability · 21+', w / 2, 560);
      ctx.font = '400 18px sans-serif';
      ctx.fillStyle = '#555';
      ctx.fillText(url.replace(/^https?:\/\//, ''), w / 2, 600);
      ctx.fillText('Powered by Bottle Hound · ShelfDrop', w / 2, 640);
    })();
  }, [store]);

  function downloadPng() {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.download = `${store.slug}-counter-qr.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }

  function downloadSvgFile() {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.download = `${store.slug}-qr.svg`;
    a.href = URL.createObjectURL(blob);
    a.click();
  }

  return (
    <div className="card poster-print" style={{ maxWidth: 480, margin: '0 auto' }}>
      <h3 style={{ textAlign: 'center' }}>Counter QR poster</h3>
      <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.9rem' }}>
        Print at the register — customers scan for your live shelf page.
      </p>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }}
      />
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginTop: '1rem',
          justifyContent: 'center',
        }}
      >
        <button type="button" className="btn btn-primary" onClick={downloadPng}>
          Download PNG
        </button>
        <button type="button" className="btn btn-ghost" onClick={downloadSvgFile}>
          Download SVG
        </button>
      </div>
    </div>
  );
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