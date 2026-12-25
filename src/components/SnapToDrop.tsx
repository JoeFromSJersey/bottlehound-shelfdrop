import { useRef, useState } from 'react';
import { api } from '../lib/api';
import type { ExtractedBottle } from '../types';

interface Props {
  onDraft: (draft: ExtractedBottle & { priceCents: number }) => void;
}

export function SnapToDrop({ onDraft }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const { data, source: src } = await api.extractPhoto(file);
      setSource(src);
      onDraft({
        ...data,
        priceCents: data.priceCents ?? 4999,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Extraction failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h3>Snap-to-Drop</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Photograph a bottle or shelf tag — we draft name, style, proof, and price for you to edit.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        className="btn btn-primary"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
      >
        {loading ? 'Reading label…' : 'Take or upload photo'}
      </button>
      {source && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Extracted via {source === 'bedrock' ? 'Amazon Bedrock vision' : 'local demo extractor'}
        </p>
      )}
      {error && <p style={{ color: '#f0ad4e', marginTop: '0.5rem' }}>{error}</p>}
    </div>
  );
}