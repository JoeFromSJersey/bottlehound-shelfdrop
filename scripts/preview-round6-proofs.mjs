import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const PREVIEW = process.env.SHELFDROP_PREVIEW_URL || 'https://preview-kuwd--shelfdrop.amplify.app';
const ROOT = new URL('../', import.meta.url).pathname;
const bear = await readFile(join(ROOT, 'public/brand/bottlehound-bear-96.png'));
const AMP = '203.0.113.1, 10.20.30.1, 10.20.30.2, 10.20.30.3';

function clearCounters() {
  spawnSync('node', ['scripts/preview-rate-counters.mjs', 'clear'], {
    cwd: ROOT,
    env: {
      ...process.env,
      AMPLIFY_BACKEND_URL:
        process.env.AMPLIFY_BACKEND_URL || 'https://source-upload-3cfbc8--shelfdrop.backend.amplify.app',
    },
    stdio: 'inherit',
  });
}

async function post(headers = {}) {
  const form = new FormData();
  form.append('photo', new Blob([bear], { type: 'image/png' }), 'b.png');
  const res = await fetch(`${PREVIEW}/api/extract`, { method: 'POST', headers, body: form });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, code: body.code ?? null };
}

async function burst15(parallel, mode) {
  const startedAt = new Date().toISOString();
  const headersFor = (i) => {
    if (mode === 'plain') return {};
    return {
      'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP}`,
      'CloudFront-Viewer-Address': `${200 + i}.60.2.2:1234`,
      'X-Real-IP': `${50 + i}.40.3.3`,
    };
  };
  let results;
  if (parallel) {
    results = await Promise.all(Array.from({ length: 15 }, (_, i) => post(headersFor(i))));
  } else {
    results = [];
    for (let i = 0; i < 15; i++) results.push(await post(headersFor(i)));
  }
  return { mode: `${parallel ? 'parallel' : 'sequential'}-${mode}`, startedAt, results };
}

function summarize(b) {
  const ok = b.results.filter((r) => r.status !== 429).length;
  const rl = b.results.filter((r) => r.code === 'rate_limited').length;
  return { ...b, ok, rateLimited: rl };
}

const report = { preview: PREVIEW, bursts: [] };
for (const [parallel, mode] of [
  [true, 'plain'],
  [false, 'plain'],
  [true, 'forged'],
]) {
  clearCounters();
  await new Promise((r) => setTimeout(r, 1000));
  report.bursts.push(summarize(await burst15(parallel, mode)));
}

console.log(JSON.stringify(report, null, 2));