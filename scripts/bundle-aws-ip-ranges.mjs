/**
 * Fetch AWS ip-ranges.json and write a trimmed bundle for viewer-IP detection.
 * CLOUDFRONT (global) + EC2 (optional SHELFDROP_AWS_IP_REGIONS comma list; when unset, all EC2).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const OUT = join(ROOT, 'server/lib/awsIpRanges.bundle.json');
const regionFilter = (process.env.SHELFDROP_AWS_IP_REGIONS || '')
  .split(',')
  .map((r) => r.trim())
  .filter(Boolean);
const useRegionFilter = regionFilter.length > 0;

const res = await fetch('https://ip-ranges.amazonaws.com/ip-ranges.json');
if (!res.ok) throw new Error(`ip-ranges fetch failed: ${res.status}`);
const raw = await res.json();

const prefixes = raw.prefixes.filter(
  (p) =>
    p.service === 'CLOUDFRONT' ||
    (p.service === 'EC2' && (!useRegionFilter || regionFilter.includes(p.region))),
);
const ipv6_prefixes = (raw.ipv6_prefixes || []).filter(
  (p) =>
    p.service === 'CLOUDFRONT' ||
    (p.service === 'EC2' && (!useRegionFilter || regionFilter.includes(p.region))),
);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      syncToken: raw.syncToken,
      createDate: raw.createDate,
      regionFilter,
      prefixes,
      ipv6_prefixes,
    },
    null,
    0,
  ),
);
console.log(`Wrote ${OUT} (${prefixes.length} IPv4, ${ipv6_prefixes.length} IPv6 prefixes)`);