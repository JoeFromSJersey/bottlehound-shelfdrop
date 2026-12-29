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
        <h2>Amplify Postgres + Auth (managed backend)</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          ShelfDrop stores, drops, and owner accounts live in the Amplify Gen 3 backend (Postgres, Data API, and Auth). This
          app is on the <strong>Basic ($0/mo) plan</strong> with <strong>maxBackendCapacityUnits: 1</strong> on preview and
          production. Published rates (US): <strong>$0.10 per BCU-hour</strong> overage and <strong>$0.125 per GB-month</strong>{' '}
          database storage overage (
          <a href="https://aws.amazon.com/amplify/pricing/" rel="noreferrer">
            Amplify pricing
          </a>
          ,{' '}
          <a href="https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html" rel="noreferrer">
            spend limits
          </a>
          ). While a backend is awake the minimum is <strong>0.5 BCU</strong>; after 5 minutes idle it sleeps at{' '}
          <strong>0 BCU</strong> (storage still accrues).
        </p>
        <p style={{ color: 'var(--text-muted)' }}>
          <strong>January 2026 estimate (preview + production branches, one backend):</strong> Basic includes{' '}
          <strong>100 BCU-hours per backend</strong> per month across its branches. If each branch stays awake about 2 hours
          per day at the 0.5 BCU floor, usage is about 2 × 0.5 × 2 h × 31 days ≈ <strong>62 BCU-hours</strong>, which stays
          inside the included 100 and costs <strong>$0 backend compute overage</strong>. Storage is well under the 1 GB-month
          per backend allowance, so storage overage is also <strong>$0</strong>. Continuous warm traffic (never sleeping) at
          0.5 BCU for 31 days on two branches would be about 744 BCU-hours before allowance and could reach roughly{' '}
          <strong>$64/mo</strong> in BCU overage; that is not expected at contest traffic.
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