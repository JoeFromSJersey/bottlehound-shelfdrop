import { readFileSync } from 'node:fs';

const PREVIEW = process.env.SHELFDROP_PREVIEW_URL || 'https://preview-kuwd--shelfdrop.amplify.app';
const SECRET = readFileSync(
  process.env.SHELFDROP_RATE_SECRET_FILE || '/opt/cursor/artifacts/.preview-rate-limit-secret',
  'utf8',
).trim();
const HDR = { 'X-ShelfDrop-Diag': SECRET };
const AMP = '203.0.113.1, 10.20.30.1, 10.20.30.2, 10.20.30.3';

async function probe(extra = {}, label = '') {
  const res = await fetch(`${PREVIEW}/api/health`, { headers: { ...HDR, ...extra } });
  const body = await res.json();
  return { label, chosenIp: body.chosenIp, identity: body.clientIdentity };
}

const entries = [];
for (let i = 0; i < 5; i++) entries.push(await probe({}, `seq-plain-${i}`));
const parallelPlain = await Promise.all(
  Array.from({ length: 5 }, (_, i) => probe({}, `par-plain-${i}`)),
);
for (let i = 0; i < 5; i++)
  entries.push(
    await probe(
      {
        'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP}`,
        'CloudFront-Viewer-Address': `${200 + i}.60.2.2:1234`,
        'X-Real-IP': `${50 + i}.40.3.3`,
      },
      `seq-forged-${i}`,
    ),
  );
const parallelForged = await Promise.all(
  Array.from({ length: 5 }, (_, i) =>
    probe(
      {
        'X-Forwarded-For': `${i}.${i}.${i}.${i}, ${AMP}`,
        'CloudFront-Viewer-Address': `${200 + i}.60.2.2:1234`,
      },
      `par-forged-${i}`,
    ),
  ),
);

console.log(
  JSON.stringify(
    {
      preview: PREVIEW,
      sequential: entries,
      parallelPlain,
      parallelForged,
      uniqueChosen: [
        ...new Set(
          [...entries, ...parallelPlain, ...parallelForged].map((e) => e.chosenIp).filter(Boolean),
        ),
      ],
    },
    null,
    2,
  ),
);