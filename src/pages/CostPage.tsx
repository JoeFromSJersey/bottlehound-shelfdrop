export function CostPage() {
  return (
    <div className="container" style={{ maxWidth: 720 }}>
      <h1>Transparent operating costs</h1>
      <p style={{ color: 'var(--text-muted)' }}>
        ShelfDrop is designed for indie shops on the AWS Amplify Gen 3 <strong>Basic ($0/mo)</strong> plan, with
        optional Amazon Bedrock vision when an owner snaps a shelf photo. Figures below follow{' '}
        <a href="https://aws.amazon.com/amplify/pricing/" rel="noreferrer">
          Amplify pricing
        </a>{' '}
        and{' '}
        <a href="https://aws.amazon.com/bedrock/pricing/" rel="noreferrer">
          Amazon Bedrock pricing
        </a>{' '}
        as of early 2027.
      </p>

      <section className="card" style={{ marginTop: '1.5rem' }}>
        <h2>Amplify Gen 3 Basic (account allowances)</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          ShelfDrop runs on the <strong>Basic</strong> plan: <strong>$0/month</strong> for Amplify itself. When an
          allowance is used up, that <em>resource pauses until the next billing cycle</em>—Basic does not bill
          optional overages (unlike Pro/Pro Plus, where overages are off by default and can be capped). Other AWS
          services you attach, such as Bedrock, bill at their own rates.
        </p>
        <ul style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
          <li>
            <strong>Hosting compute (builds + server rendering):</strong> <strong>5 vCPU-hours</strong> and{' '}
            <strong>400 GB-hours</strong> memory per month, shared across your account (preview builds count toward
            this pool). Batch preview deploys during development to stay inside the allowance.
          </li>
          <li>
            <strong>Backend compute (Postgres + Data API + Auth):</strong>{' '}
            <strong>100 BCU-hours per backend</strong> per month (preview and production branches on the same backend
            share this pool). While awake the backend uses at least <strong>0.5 BCU</strong>; after ~5 minutes idle it
            sleeps at <strong>0 BCU</strong>. On Basic, auto-scaling tops out at <strong>1 BCU</strong> (plan limit—not
            configured in <code>amplify.jsonc</code>).
          </li>
          <li>
            <strong>Database storage:</strong> <strong>1 GB-month per backend</strong> included.
          </li>
          <li>
            <strong>CDN:</strong> <strong>1M requests</strong> and <strong>100 GB</strong> data transfer included;
            delivery pauses at the cap on Basic.
          </li>
        </ul>
      </section>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>January 2027 estimate (ShelfDrop on Basic)</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          One Amplify backend with <strong>preview</strong> and <strong>production</strong> branches, light shop-owner
          traffic, demo shelf use for judges, and <strong>batched preview deploys</strong> (not every CI push).
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
              <th style={{ padding: '0.5rem 0' }}>Line item</th>
              <th>Expected</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Amplify plan fee</td>
              <td>$0</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Build / hosting vCPU-hours (5 included)</td>
              <td>$0 if within allowance; hosting pauses if exceeded</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Backend BCU-hours (100 per backend)</td>
              <td>
                Example: ~2 h awake/day at 0.5 BCU × 31 days ≈ <strong>31 BCU-hours</strong>—inside allowance →{' '}
                <strong>$0</strong>
              </td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Database storage (&lt;1 GB)</td>
              <td>$0 on Basic</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Social cards &amp; QR posters (browser Canvas)</td>
              <td>$0</td>
            </tr>
            <tr>
              <td style={{ padding: '0.5rem 0' }}>Outbound HTTPS webhooks</td>
              <td>$0 marginal</td>
            </tr>
          </tbody>
        </table>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          If backend compute were somehow <em>continuously</em> awake all month at 0.5 BCU, usage would be about{' '}
          <strong>365 BCU-hours</strong>—above the 100-hour Basic allowance. On Basic, Amplify{' '}
          <strong>pauses</strong> backend-dependent features rather than charging BCU overage. Pro plans can enable paid
          overages; ShelfDrop is intentionally on Basic for the contest alpha.
        </p>
      </section>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>Variable: Amazon Bedrock (Snap-to-Drop)</h2>
        <p>
          The Node API calls <strong>Amazon Nova Lite</strong> on the server only. Deployed hosts error clearly when
          vision is unavailable; deterministic mock extraction is allowed only for local/tests with{' '}
          <code>SHELFDROP_ALLOW_MOCK_EXTRACTOR=1</code>.
        </p>
        <p style={{ color: 'var(--text-muted)' }}>
          Nova Lite is billed <strong>per token</strong>, not per photo flat rate. Published US on-demand rates for Nova
          Lite understanding models are on the order of{' '}
          <strong>$0.00006 per 1,000 input tokens</strong> and{' '}
          <strong>$0.00024 per 1,000 output tokens</strong> (see the Amazon Nova table on{' '}
          <a href="https://aws.amazon.com/bedrock/pricing/" rel="noreferrer">
            Bedrock pricing
          </a>
          ). A shelf photo is sent as <strong>image input tokens</strong> plus a short text prompt; the model returns a
          small JSON object (output tokens). At indie volumes, each read is typically <strong>well under $0.01</strong>.
        </p>
        <p style={{ color: 'var(--text-muted)' }}>
          Abuse protection: <code>/api/extract</code> uses Postgres rate counters with hashed viewer identity:{' '}
          <strong>12 reads/minute</strong> per visitor, <strong>60 reads/day</strong> per visitor (
          <code>SHELFDROP_EXTRACT_VISITOR_DAILY_CAP</code>), then a shared <strong>500 reads/day</strong> app cap (
          <code>SHELFDROP_EXTRACT_DAILY_CAP</code>). A visitor refused by their own daily cap does not consume the shared
          pool. Refusals are clear if the limiter database is unreachable. File size and type limits still apply.
        </p>
      </section>

      <article style={{ marginTop: '1.5rem', lineHeight: 1.65, color: 'var(--text-muted)' }}>
        <h2 style={{ color: 'var(--text)' }}>Why this architecture stays cheap</h2>
        <p>
          Independent spirits retailers do not need another SaaS dashboard with per-seat pricing. ShelfDrop keeps hosting
          on Amplify Basic, authoritative inventory in managed Postgres, and pay-per-token vision only when someone
          photographs a label. Marketing assets render in the browser with HTML5 Canvas—no template API or CDN image
          pipeline fees.
        </p>
        <p>
          The public shelf is informational only (21+, no cart). Store owners authenticate with Amplify Auth; the demo
          shelf at <code>/s/pine-barrens-spirits</code> stays open so judges can test Snap-to-Drop, stock toggles, PNG
          exports, and the JSON feed without signing in.
        </p>
        <p>
          Bottle Hound integration is a read-only JSON feed plus optional HMAC webhooks—no shared private database.
          Operating ShelfDrop on its own AWS account keeps Bottle Hound credentials out of this repo.
        </p>
        <p>
          <strong>Summary:</strong> $0/month Amplify platform baseline on Basic when allowances suffice, plus small
          Bedrock token charges for active photo reads. Client-side creative exports stay free at craft-shop scale.
        </p>
      </article>

      <p className="age-notice" style={{ marginTop: '2rem' }}>
        21+ · Please drink responsibly
      </p>
    </div>
  );
}