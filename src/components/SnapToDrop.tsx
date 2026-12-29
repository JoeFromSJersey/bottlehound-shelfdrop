import { useRef, useState } from 'react';
import { api } from '../lib/api';
import type { ExtractedBottle } from '../types';

const SAMPLE_PHOTOS = [
  {
    id: 'quillmarsh',
    file: '/samples/sample-quillmarsh.jpg',
    downloadName: 'sample-quillmarsh.jpg',
    label: 'Quillmarsh Single Barrel Bourbon (fictional sample)',
    thumb: '/samples/sample-quillmarsh.jpg',
  },
  {
    id: 'tallow-fern',
    file: '/samples/sample-tallow-fern.jpg',
    downloadName: 'sample-tallow-fern.jpg',
    label: 'Tallow Fern Straight Rye (fictional sample)',
    thumb: '/samples/sample-tallow-fern.jpg',
  },
] as const;

interface Props {
  onDraft: (draft: ExtractedBottle & { priceCents: number }) => void;
}

export function SnapToDrop({ onDraft }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    setError(null);
    setSource(null);
    try {
      const { data, source: src } = await api.extractPhoto(file);
      setSource(src);
      onDraft({
        ...data,
        priceCents: data.priceCents ?? 4999,
      });
    } catch (e) {
      setSource(null);
      setError(e instanceof Error ? e.message : 'Extraction failed');
    } finally {
      setLoading(false);
    }
  }

  async function runSample(sample: (typeof SAMPLE_PHOTOS)[number]) {
    const res = await fetch(sample.file);
    const blob = await res.blob();
    const file = new File([blob], sample.downloadName, {
      type: blob.type || 'image/jpeg',
    });
    await handleFile(file);
  }

  return (
    <div className="card snap-to-drop">
      <h3>Snap-to-Drop</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Photograph a bottle or shelf tag. We draft name, style, proof, and price for you to edit.
      </p>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="snap-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading}
          onClick={() => cameraRef.current?.click()}
        >
          {loading ? 'Reading label…' : 'Take photo'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={loading}
          onClick={() => uploadRef.current?.click()}
        >
          Upload photo
        </button>
      </div>

      <div className="sample-photos">
        <p className="sample-photos-title">Try a sample shelf photo (fictional)</p>
        <div className="sample-photos-grid">
          {SAMPLE_PHOTOS.map((sample) => (
            <div key={sample.id} className="sample-photo-card">
              <button
                type="button"
                className="sample-thumb-btn"
                disabled={loading}
                onClick={() => void runSample(sample)}
              >
                <img src={sample.thumb} alt="" />
                <span>{sample.label}</span>
              </button>
              <a className="sample-download" href={sample.file} download={sample.downloadName}>
                Download for demo video
              </a>
            </div>
          ))}
        </div>
      </div>

      {source && !error && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Extracted via{' '}
          {source === 'bedrock'
            ? 'Amazon Bedrock vision'
            : 'local demo extractor (opt-in dev mode only)'}
        </p>
      )}
      {error && (
        <p className="snap-extract-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}