import { Link } from 'react-router-dom';

export function LandingPage() {
  return (
    <div className="container">
      <section style={{ padding: '2rem 0 3rem', textAlign: 'center', maxWidth: 720, margin: '0 auto' }}>
        <p style={{ color: 'var(--gold)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          Bottle Hound presents
        </p>
        <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', marginBottom: '1rem' }}>
          Live whiskey shelves for independent shops
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', marginBottom: '2rem' }}>
          ShelfDrop turns aisle photos into a public shelf page, social drop cards, and a counter QR kit for
          in-store visibility and marketing only. No e-commerce, no checkout, no shipping.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}>
          <Link to="/s/pine-barrens-spirits" className="btn btn-primary" style={{ fontSize: '1.05rem', padding: '0.85rem 1.5rem' }}>
            Explore Demo Store
          </Link>
          <Link to="/dashboard" className="btn btn-ghost">
            Store owner sign in
          </Link>
        </div>
      </section>

      <section className="grid-2" style={{ marginBottom: '2.5rem' }}>
        <article className="card">
          <h3>Snap-to-Drop</h3>
          <p style={{ color: 'var(--text-muted)' }}>
            Upload a bottle or shelf-tag photo. Amazon Bedrock vision (with a local demo fallback) drafts bottle
            details you can edit and publish in seconds.
          </p>
        </article>
        <article className="card">
          <h3>1-tap stock status</h3>
          <p style={{ color: 'var(--text-muted)' }}>
            Flip bottles between In Stock, Low Stock, and Sold Out. Your public{' '}
            <code>/s/your-slug</code> page updates instantly with a last-updated timestamp.
          </p>
        </article>
        <article className="card">
          <h3>Instant marketing kit</h3>
          <p style={{ color: 'var(--text-muted)' }}>
            Download 9:16 story and 1:1 feed PNGs in the browser with zero external design APIs. Includes store URL and 21+ footer.
          </p>
        </article>
        <article className="card">
          <h3>Bottle Hound bridge</h3>
          <p style={{ color: 'var(--text-muted)' }}>
            Read-only <code>/api/stores/:slug/drops.json</code> feed plus optional HMAC-signed webhooks for future ingestion, fully separate from Bottle Hound&apos;s private backend.
          </p>
        </article>
      </section>

      <section className="card" style={{ textAlign: 'center' }}>
        <h3>Built for AWS Amplify Gen 3</h3>
        <p style={{ color: 'var(--text-muted)', maxWidth: 560, margin: '0 auto' }}>
          React + Vite frontend, Node API on Amplify compute, Postgres migrations with row-level security, and Amplify Auth, deployable on the free tier to{' '}
          <strong>shelfdrop.bottlehoundapp.com</strong>.
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '1rem' }}>
          21+ · Please drink responsibly · Informational only
        </p>
      </section>
    </div>
  );
}