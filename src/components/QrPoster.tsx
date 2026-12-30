import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { Store } from '../types';
import { shelfUrl } from '../lib/format';
import { paintCounterPoster, POSTER_HEIGHT, POSTER_WIDTH } from '../lib/counterPoster';

interface Props {
  store: Store;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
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
      canvas.width = POSTER_WIDTH;
      canvas.height = POSTER_HEIGHT;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const qr = document.createElement('canvas');
      await QRCode.toCanvas(qr, url, { width: 400, margin: 2, errorCorrectionLevel: 'M' });
      const bear = await loadImage('/brand/bottlehound-bear-96.png');
      await paintCounterPoster(ctx, store, url, qr, bear);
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
    <div className="card poster-print" style={{ maxWidth: 520, margin: '0 auto' }}>
      <h3 style={{ textAlign: 'center' }}>Counter QR poster</h3>
      <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.9rem' }}>
        Print on US Letter at the register. Customers scan for your live shelf page.
      </p>
      <canvas
        ref={canvasRef}
        className="poster-canvas"
        style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }}
      />
      <div className="poster-actions">
        <button type="button" className="btn btn-primary" onClick={downloadPng}>
          Download PNG
        </button>
        <button type="button" className="btn btn-ghost" onClick={downloadSvgFile}>
          Download QR SVG
        </button>
      </div>
    </div>
  );
}