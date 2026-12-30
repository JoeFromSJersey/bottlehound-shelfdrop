import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PriceField } from '../components/PriceField';
import { SnapToDrop } from '../components/SnapToDrop';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import * as sessionAuth from '../lib/sessionAuth';
import { EMPTY_DROP_DRAFT, type DropDraft } from '../lib/dropDraft';
import { formatShelfPrice, shelfUrl } from '../lib/format';
import type { Drop, DropStatus, Store } from '../types';

export function DashboardPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [activeStore, setActiveStore] = useState<Store | null>(null);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [draft, setDraft] = useState<DropDraft>({ ...EMPTY_DROP_DRAFT });
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [editingDropId, setEditingDropId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<DropDraft>({ ...EMPTY_DROP_DRAFT });
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    void api.me().then((res) => {
      if (res?.user) setUser(res.user);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    void api.myStores().then(({ stores: s }) => {
      setStores(s);
      if (s[0]) setActiveStore(s[0]);
    });
  }, [user]);

  useEffect(() => {
    if (!activeStore) return;
    void api.getStore(activeStore.slug).then((d) => setDrops(d.drops));
    setWebhookUrl(activeStore.webhookUrl ?? '');
    setWebhookSecret(activeStore.webhookSecret);
  }, [activeStore]);

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    try {
      if (mode === 'signup') {
        await sessionAuth.signUp(email, password);
        setMessage('Account created. Sign in below.');
        setMode('signin');
        return;
      }
      const u = await sessionAuth.signIn(email, password);
      setUser(u);
      setMessage(null);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Auth failed');
    }
  }

  async function createStore(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '');
    const slug = String(fd.get('slug') ?? '');
    const { store } = await api.createStore({
      name,
      slug,
      city: String(fd.get('city') ?? ''),
      state: String(fd.get('state') ?? ''),
      address: String(fd.get('address') ?? ''),
      hours: String(fd.get('hours') ?? ''),
    });
    setStores((prev) => [...prev, store]);
    setActiveStore(store);
  }

  async function publishDrop(e: FormEvent) {
    e.preventDefault();
    if (!activeStore) return;
    const { drop } = await api.createDrop(activeStore.id, draft);
    setDrops((prev) => [...prev, drop]);
    setDraft({ ...EMPTY_DROP_DRAFT });
    setMessage('Drop published');
  }

  async function cycleStatus(drop: Drop) {
    const order: DropStatus[] = ['in_stock', 'low_stock', 'sold_out'];
    const next = order[(order.indexOf(drop.status) + 1) % order.length];
    const { drop: updated } = await api.setDropStatus(drop.id, next);
    setDrops((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  }

  function startEdit(drop: Drop) {
    setEditingDropId(drop.id);
    setEditDraft({
      bottleName: drop.bottleName,
      distillery: drop.distillery,
      style: drop.style,
      proof: drop.proof,
      ageStatement: drop.ageStatement,
      priceCents: drop.priceCents,
    });
    setDeleteConfirmId(null);
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingDropId) return;
    const { drop: updated } = await api.updateDrop(editingDropId, editDraft);
    setDrops((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setEditingDropId(null);
    setMessage('Bottle updated on shelf');
  }

  async function confirmDelete(dropId: string) {
    await api.deleteDrop(dropId);
    setDrops((prev) => prev.filter((d) => d.id !== dropId));
    setDeleteConfirmId(null);
    if (editingDropId === dropId) setEditingDropId(null);
    setMessage('Bottle removed from shelf');
  }

  async function saveWebhook() {
    if (!activeStore) return;
    const { store } = await api.updateStore(activeStore.id, { webhookUrl });
    setActiveStore(store);
    setWebhookSecret(store.webhookSecret);
    setMessage('Webhook settings saved');
  }

  if (!user) {
    return (
      <div className="container" style={{ maxWidth: 420 }}>
        <h1>Store dashboard</h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Sign in to manage your shelf. Or{' '}
          <Link to="/s/pine-barrens-spirits">explore the demo store</Link> with no login.
        </p>
        <form className="card" onSubmit={(e) => void handleAuth(e)}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              minLength={6}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: '100%', marginTop: '0.5rem' }}
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          >
            {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
          </button>
          {message && <p style={{ color: '#f0ad4e' }}>{message}</p>}
        </form>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '1rem' }}>
          Accounts use Amplify Auth (email and password). Sessions are stored by the Amplify backend and survive
          redeploys. If your project requires email verification, check the inbox before signing in.
        </p>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <h1 style={{ marginBottom: 0 }}>Dashboard</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>{user.email}</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => void sessionAuth.signOut().then(() => setUser(null))}
        >
          Sign out
        </button>
      </div>

      {stores.length === 0 ? (
        <form className="card" onSubmit={(e) => void createStore(e)} style={{ maxWidth: 520 }}>
          <h3>Create your store</h3>
          <div className="field">
            <label>Store name</label>
            <input name="name" required placeholder="Harborview Spirits" />
          </div>
          <div className="field">
            <label>URL slug</label>
            <input name="slug" required placeholder="harborview-spirits" pattern="[a-z0-9-]+" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>City</label>
              <input name="city" />
            </div>
            <div className="field">
              <label>State</label>
              <input name="state" maxLength={2} placeholder="NJ" />
            </div>
          </div>
          <div className="field">
            <label>Address</label>
            <input name="address" />
          </div>
          <div className="field">
            <label>Hours</label>
            <input name="hours" placeholder="Mon-Sat 10-8" />
          </div>
          <button type="submit" className="btn btn-primary">
            Save store profile
          </button>
        </form>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            {stores.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`btn ${activeStore?.id === s.id ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setActiveStore(s)}
              >
                {s.name}
              </button>
            ))}
          </div>

          {activeStore && (
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div style={{ display: 'grid', gap: '1rem' }}>
                <SnapToDrop onDraft={(d) => setDraft(d)} />
                <form className="card" onSubmit={(e) => void publishDrop(e)}>
                  <h3>Publish drop</h3>
                  <div className="field">
                    <label>Bottle name</label>
                    <input
                      value={draft.bottleName}
                      onChange={(e) => setDraft({ ...draft, bottleName: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Distillery</label>
                    <input
                      value={draft.distillery}
                      onChange={(e) => setDraft({ ...draft, distillery: e.target.value })}
                    />
                  </div>
                  <div className="grid-2">
                    <div className="field">
                      <label>Style</label>
                      <input
                        value={draft.style}
                        onChange={(e) => setDraft({ ...draft, style: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Proof</label>
                      <input
                        value={draft.proof}
                        onChange={(e) => setDraft({ ...draft, proof: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Age statement</label>
                    <input
                      value={draft.ageStatement}
                      onChange={(e) => setDraft({ ...draft, ageStatement: e.target.value })}
                    />
                  </div>
                  <PriceField
                    id="publish-price"
                    cents={draft.priceCents}
                    onChangeCents={(priceCents) => setDraft({ ...draft, priceCents })}
                  />
                  <button type="submit" className="btn btn-primary">
                    Publish to shelf
                  </button>
                </form>
              </div>

              <div style={{ display: 'grid', gap: '1rem' }}>
                <div className="card">
                  <h3>Live shelf</h3>
                  <p>
                    <Link to={`/s/${activeStore.slug}`}>{shelfUrl(activeStore.slug)}</Link>
                  </p>
                  <Link className="btn btn-ghost" to={`/s/${activeStore.slug}/poster`}>
                    QR poster
                  </Link>
                </div>

                <div className="card">
                  <h3>Stock (1-tap)</h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {drops.map((drop) => (
                      <li
                        key={drop.id}
                        style={{
                          display: 'grid',
                          gap: '0.5rem',
                          padding: '0.75rem 0',
                          borderBottom: '1px solid var(--border)',
                        }}
                      >
                        {editingDropId === drop.id ? (
                          <form onSubmit={(e) => void saveEdit(e)} className="stack-tight">
                            <div className="field">
                              <label>Bottle name</label>
                              <input
                                value={editDraft.bottleName}
                                onChange={(e) => setEditDraft({ ...editDraft, bottleName: e.target.value })}
                                required
                              />
                            </div>
                            <div className="field">
                              <label>Distillery</label>
                              <input
                                value={editDraft.distillery}
                                onChange={(e) => setEditDraft({ ...editDraft, distillery: e.target.value })}
                              />
                            </div>
                            <div className="grid-2">
                              <div className="field">
                                <label>Style</label>
                                <input
                                  value={editDraft.style}
                                  onChange={(e) => setEditDraft({ ...editDraft, style: e.target.value })}
                                />
                              </div>
                              <div className="field">
                                <label>Proof</label>
                                <input
                                  value={editDraft.proof}
                                  onChange={(e) => setEditDraft({ ...editDraft, proof: e.target.value })}
                                />
                              </div>
                            </div>
                            <div className="field">
                              <label>Age</label>
                              <input
                                value={editDraft.ageStatement}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, ageStatement: e.target.value })
                                }
                              />
                            </div>
                            <PriceField
                              id={`edit-price-${drop.id}`}
                              cents={editDraft.priceCents}
                              onChangeCents={(priceCents) => setEditDraft({ ...editDraft, priceCents })}
                            />
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                              <button type="submit" className="btn btn-primary">
                                Save bottle
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => setEditingDropId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <span>
                              {drop.bottleName} · {formatShelfPrice(drop.priceCents)}{' '}
                              <StatusBadge status={drop.status} />
                            </span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                              <button type="button" className="btn btn-ghost" onClick={() => void cycleStatus(drop)}>
                                Toggle stock
                              </button>
                              <button type="button" className="btn btn-ghost" onClick={() => startEdit(drop)}>
                                Edit
                              </button>
                              {deleteConfirmId === drop.id ? (
                                <>
                                  <span style={{ fontSize: '0.9rem', alignSelf: 'center' }}>Remove this bottle?</span>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() => void confirmDelete(drop.id)}
                                  >
                                    Yes, delete
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost"
                                    onClick={() => setDeleteConfirmId(null)}
                                  >
                                    No
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-ghost"
                                  onClick={() => {
                                    setDeleteConfirmId(drop.id);
                                    setEditingDropId(null);
                                  }}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card">
                  <h3>Webhook (Bottle Hound bridge)</h3>
                  <div className="field">
                    <label>Webhook URL</label>
                    <input value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://..." />
                  </div>
                  {webhookSecret && (
                    <p style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
                      Signing secret: <code>{webhookSecret}</code>
                    </p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button type="button" className="btn btn-primary" onClick={() => void saveWebhook()}>
                      Save webhook
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() =>
                        void api.rotateWebhookSecret(activeStore.id).then(({ webhookSecret: s }) => {
                          setWebhookSecret(s);
                          setMessage('Rotated webhook secret');
                        })
                      }
                    >
                      Rotate secret
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => void api.webhookTest(activeStore.id).then(() => setMessage('Test webhook sent'))}
                    >
                      Send test
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {message && (
        <p style={{ marginTop: '1rem', color: 'var(--gold)' }} role="status">
          {message}
        </p>
      )}
    </div>
  );
}