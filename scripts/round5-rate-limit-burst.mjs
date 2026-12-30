import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const PREVIEW = process.env.SHELFDROP_PREVIEW_URL || 'https://preview-kuwd--shelfdrop.amplify.app';
const mode = process.argv[2] || 'plain';
const COUNT = Number(process.argv[3]) || 15;
const ROOT = new URL('../', import.meta.url).pathname;
const TINY = await readFile(join(ROOT, 'public/brand/bottlehound-bear-96.png'));
const AMP_SUFFIX = '203.0.113.1, 10.20.30.1, 10.20.30.2, 10.20.30.3';

function headersFor(i) {
  if (mode === 'plain') return {};
  if (mode === 'xff') return { 'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP_SUFFIX}` };
  if (mode === 'cf') return { 'CloudFront-Viewer-Address': `${100 + i}.50.1.1:1234` };
  if (mode === 'both') {
    return {
      'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP_SUFFIX}`,
      'CloudFront-Viewer-Address': `${200 + i}.60.2.2:1234`,
    };
  }
  if (mode === 'triple') {
    return {
      'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP_SUFFIX}`,
      'CloudFront-Viewer-Address': `${200 + i}.60.2.2:1234`,
      'X-Real-IP': `${50 + i}.40.3.3`,
    };
  }
  throw new Error(`unknown mode ${mode} (plain|xff|cf|both|triple)`);
}

async function extract(i) {
  const form = new FormData();
  form.append('photo', new Blob([TINY], { type: 'image/png' }), 'tiny.png');
  const res = await fetch(`${PREVIEW}/api/extract`, { method: 'POST', headers: headersFor(i), body: form });
  const body = await res.json().catch(() => null);
  const code = body && typeof body === 'object' && 'code' in body ? body.code : null;
  return { status: res.status, code };
}

const results = [];
for (let i = 0; i < COUNT; i++) results.push(await extract(i));

console.log(
  JSON.stringify(
    {
      preview: PREVIEW,
      mode,
      count: COUNT,
      startedAt: new Date().toISOString(),
      results,
      success: results.filter((r) => r.status !== 429).length,
      rateLimited: results.filter((r) => r.code === 'rate_limited').length,
    },
    null,
    2,
  ),
);