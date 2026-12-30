/**
 * Ops helper: read or clear preview Postgres rate-limit counters via service role.
 * Usage:
 *   node scripts/preview-rate-counters.mjs list
 *   node scripts/preview-rate-counters.mjs clear   # preview maintenance only
 */
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';

const action = process.argv[2] || 'list';

if (!process.env.AMPLIFY_BACKEND_URL) {
  console.error('AMPLIFY_BACKEND_URL is not set. Run against a host/env with the preview backend configured.');
  process.exit(1);
}

const admin = createClientFromEnv({ awsCredentialsProvider: fromNodeProviderChain() });

if (action === 'list') {
  const { data, error } = await admin.from('shelfdrop_rate_counters').select('scope,bucket_id,count,window_key');
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  const rows = data ?? [];
  const byScope = {};
  for (const row of rows) {
    byScope[row.scope] ??= { buckets: 0, total: 0, max: 0 };
    byScope[row.scope].buckets += 1;
    byScope[row.scope].total += row.count;
    byScope[row.scope].max = Math.max(byScope[row.scope].max, row.count);
  }
  console.log(JSON.stringify({ rows: rows.length, byScope, extractDaily: rows.filter((r) => r.scope === 'extract_daily') }, null, 2));
} else if (action === 'clear') {
  const { error } = await admin.from('shelfdrop_rate_counters').delete().neq('scope', '');
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  console.log('Cleared shelfdrop_rate_counters');
} else {
  console.error('Use: list | clear');
  process.exit(1);
}