import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AgeNotice } from '../components/AgeNotice';
import { PriceField } from '../components/PriceField';
import { SnapToDrop } from '../components/SnapToDrop';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import { downloadCanvas, renderSocialCard } from '../lib/socialCards';
import type { Drop, DropStatus, Store } from '../types';

const CYCLE: DropStatus[] = ['in_stock', 'low_stock', 'sold_out'];

export function ShelfPage() {
  const { slug = '' } = useParams();
  const [store, setStore] = useState<Store | null>(null);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [manageMode, setManageMode] = useState(true);
  const [draft, setDraft] = useState({
    bottleName: '',
    distillery: '',
    style: 'Bourbon',
    proof: '',
    ageStatement: 'NAS',
    priceCents: 4999,
  });

  const load = useCallback(async () => {
    try {
      const data = await api.getStore(slug);
      setStore(data.store);
      setDrops(data.drops);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load shelf');
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStatus(drop: Drop) {
    const next = CYCLE[(CYCLE.indexOf(drop.status) + 1) % CYCLE.length];
    const { drop: updated } = await api.setDropStatus(drop.id, next);
    setDrops((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    void load();
  }

  async function publishDemoDrop() {
    if (!store || !draft.bottleName) return;
    await api.createDrop(store.id, draft);
    setDraft({
      bottleName: '',
      distillery: '',
      style: 'Bourbon',
      proof: '',
      ageStatement: 'NAS',
      priceCents: 4999,
    });
    void load();
  }

  function exportCard(drop: Drop, format: 'story' | 'square') {
    if (!store) return;
    const canvas = renderSocialCard(store, drop, format);
    downloadCanvas(canvas, `${store.slug}-${drop.id}-${format}.png`);
  }

  const lastUpdated =
    drops.reduce((max, d) => (d.updatedAt > max ? d.updatedAt : max), store?.updatedAt ?? '') ||
    store?.updatedAt;

  if (error) {
    return (
      <div className="container">
        <p>{error}</p>
        <Link to="/">Back home</Link>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="container">
        <p>Loading shelf…</p>
      </div>
    );
  }

  const accent = store.accentColor || '#D98A2B';

  return (
    <div>
      <div
        style={{
          borderBottom: `3px solid ${accent}`,
          background: 'var(--bg-card)',
          padding: '1.5rem 0',
        }}
      >
        <div className="container">
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            {store.city}, {store.state}
          </p>
          <h1 style={{ margin: '0.25rem 0' }}>{store.name}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            {store.address} · {store.hours}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem', alignItems: 'center' }}>
            <Link to={`/s/${slug}/poster`} className="btn btn-ghost">
              Counter QR poster
            </Link>
            {store.isDemo && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setManageMode((m) => !m)}
                >
                  {manageMode ? 'Hide demo controls' : 'Try demo owner controls'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void api.resetDemo().then(() => load())}
                >
                  Restore default demo shelf
                </button>
                <a
                  className="btn btn-ghost"
                  href={`/api/stores/${slug}/drops.json`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View JSON feed
                </a>
              </>
            )}
          </div>
          {lastUpdated && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              Last updated {new Date(lastUpdated).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {store.isDemo && manageMode && (
        <div className="container" style={{ marginTop: '1rem', display: 'grid', gap: '1rem' }}>
          <SnapToDrop onDraft={(d) => setDraft({ ...d, priceCents: d.priceCents })} />
          <div className="card">
            <h3>Demo: publish extracted drop</h3>
            <div className="grid-2">
              <div className="field">
                <label>Bottle</label>
                <input
                  value={draft.bottleName}
                  onChange={(e) => setDraft({ ...draft, bottleName: e.target.value })}
                />
              </div>
              <PriceField
                id="demo-publish-price"
                cents={draft.priceCents}
                onChangeCents={(priceCents) => setDraft({ ...draft, priceCents })}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={() => void publishDemoDrop()}>
              Add to demo shelf
            </button>
          </div>
        </div>
      )}

      <CardList
        drops={drops}
        manageMode={store.isDemo ? manageMode : false}
        onToggle={(d) => void toggleStatus(d)}
        onExport={exportCard}
      />

      <AgeNotice />
    </div>
  );
}

function CardList({
  drops,
  manageMode,
  onToggle,
  onExport,
}: {
  drops: Drop[];
  manageMode: boolean;
  onToggle: (d: Drop) => void;
  onExport: (d: Drop, f: 'story' | 'square') => void;
}) {
  return (
    <div className="container" style={{ marginTop: '1.5rem' }}>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '1rem' }}>
        {drops.map((drop) => (
          <li key={drop.id} className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div>
                <h3 style={{ marginBottom: '0.25rem' }}>{drop.bottleName}</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  {drop.distillery} · {drop.style} · {drop.proof} proof · {drop.ageStatement}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ margin: '0 0 0.35rem', fontSize: '1.35rem', fontWeight: 700 }}>{formatPrice(drop.priceCents)}</p>
                <StatusBadge status={drop.status} />
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn btn-ghost" onClick={() => onExport(drop, 'story')}>
                Story PNG
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => onExport(drop, 'square')}>
                Feed PNG
              </button>
              {manageMode && (
                <button type="button" className="btn btn-primary" onClick={() => void onToggle(drop)}>
                  Toggle stock
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}