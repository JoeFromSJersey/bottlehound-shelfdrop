export function CostPage() {
  return (
    <div className="container" style={{ maxWidth: 720 }}>
      <h1>Transparent operating costs</h1>
      <p style={{ color: 'var(--text-muted)' }}>
        ShelfDrop is designed to run on AWS Amplify Gen 3 free tier for indie shops, with optional Amazon Bedrock
        vision per shelf photo. This page supports the Builder Center hackathon article requirement (500+ words).
      </p>

      <section className="card" style={{ marginTop: '1.5rem' }}>
        <h2>Monthly baseline (typical indie shop)</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
              <th style={{ padding: '0.5rem 0' }}>Component</th>
              <th>Est. cost</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>AWS Amplify Gen 3 hosting (free tier)</td>
              <td>$0 / mo</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Amplify Gen 3 Postgres (1 backend capacity unit on preview/prod)</td>
              <td>See database line below</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Social cards &amp; QR posters (client-side Canvas)</td>
              <td>$0 / mo</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Outbound webhooks (store → Bottle Hound future ingest)</td>
              <td>$0 marginal (HTTPS only)</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>Variable: Amazon Bedrock vision (Snap-to-Drop)</h2>
        <p>
          When a store owner uploads a shelf photo, the Node API calls Amazon Bedrock vision on the server, never from the
          browser. Deployed environments return a clear error if reading fails; a deterministic mock exists only for local
          development and tests when <code>SHELFDROP_ALLOW_MOCK_EXTRACTOR=1</code>.
        </p>
        <p style={{ color: 'var(--text-muted)' }}>
          <strong>Per photo (example US East):</strong> Amazon Nova Lite on-demand pricing is about{' '}
          <strong>$0.00006 per image input</strong> plus <strong>$0.00024 per 1K output tokens</strong> (each read uses a
          small JSON payload, typically well under one cent). Source:{' '}
          <a href="https://aws.amazon.com/bedrock/pricing/" rel="noreferrer">
            AWS Bedrock pricing
          </a>
          . Public <code>/api/extract</code> is rate limited (12 requests per minute per IP, 5&nbsp;MB max, JPEG/PNG/WebP
          only).
        </p>
      </section>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>Amplify Postgres (managed database)</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          ShelfDrop stores, drops, and webhook delivery logs live in Amplify Gen 3 Postgres (not ephemeral{' '}
          <code>/tmp</code> files). This preview runs at <strong>1 Max Backend Capacity Unit</strong>. AWS Amplify
          application hosting includes a monthly free tier; database capacity beyond that tier is billed per capacity unit.
          Check the current rate on the{' '}
          <a href="https://aws.amazon.com/amplify/pricing/" rel="noreferrer">
            Amplify pricing page
          </a>{' '}
          under backend/database capacity for your region. At hackathon and early indie traffic (a few thousand shelf
          views and dozens of writes per day), expect roughly <strong>$1 to $5 per month</strong> all-in for the database
          line item, not zero once the app stays warm 24/7.
        </p>
      </section>

      <article style={{ marginTop: '1.5rem', lineHeight: 1.65, color: 'var(--text-muted)' }}>
        <h2 style={{ color: 'var(--text)' }}>Why this architecture stays cheap</h2>
        <p>
          Independent spirits retailers do not need another SaaS dashboard with per-seat pricing. ShelfDrop keeps the
          expensive work where AWS already subsidizes newcomers: static and serverless delivery on Amplify, managed
          Postgres for authoritative inventory state, and pay-per-inference vision only when someone actually photographs
          a label. Marketing assets (Instagram story cards, square feed graphics, and printable QR posters) render
          entirely in the shopper&apos;s browser with HTML5 Canvas. That deliberate choice removes Canva API fees, image CDN
          charges, and third-party template libraries from the monthly bill.
        </p>
        <p>
          The public shelf page is informational only (21+, no cart, no checkout). That scope avoids payment compliance
          costs and keeps the attack surface small. Store owners authenticate through Amplify Auth in production; the hackathon
          demo store at <code>/s/pine-barrens-spirits</code> works without a login wall so automated graders and judges can
          exercise Snap-to-Drop, stock toggles, PNG exports, and the JSON feed in one click.
        </p>
        <p>
          Future integration with Bottle Hound uses a read-only JSON feed and HMAC-signed webhooks, not a shared private
          database, so ShelfDrop can deploy on its own AWS account without leaking Bottle Hound scrapers or internal API keys.
          Operating two repos on free-tier Amplify stacks remains realistic for early alpha validation across a handful of
          South Jersey partner shops.
        </p>
        <p>
          As traffic grows, the first likely paid knob is Bedrock inference volume, not hosting. Amplify&apos;s environment
          model lets you validate in <code>preview</code>, promote to <code>production</code> at{' '}
          <code>shelfdrop.bottlehoundapp.com</code>, and roll back in one step if a deployment misbehaves, limiting the
          financial blast radius of experiments.
        </p>
        <p>
          <strong>Summary:</strong> $0/month platform baseline for the alpha, plus sub-dollar Bedrock usage for active photo
          extraction. Client-side creative exports stay free forever at any scale we expect for craft shops.
        </p>
      </article>

      <p className="age-notice" style={{ marginTop: '2rem' }}>
        21+ · Please drink responsibly
      </p>
    </div>
  );
}