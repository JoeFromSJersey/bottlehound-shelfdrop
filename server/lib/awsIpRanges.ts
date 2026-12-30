import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type RangeBundle = {
  prefixes: { ip_prefix: string; service: string; region: string }[];
  ipv6_prefixes: { ipv6_prefix: string; service: string; region: string }[];
};

let bundle: RangeBundle | null = null;

function loadBundle(): RangeBundle {
  if (bundle) return bundle;
  const path = fileURLToPath(new URL('./awsIpRanges.bundle.json', import.meta.url));
  bundle = JSON.parse(readFileSync(path, 'utf8')) as RangeBundle;
  return bundle;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    const oct = Number(p);
    if (!Number.isInteger(oct) || oct < 0 || oct > 255) return null;
    n = (n << 8) + oct;
  }
  return n >>> 0;
}

function ipv4InCidr(ip: string, cidr: string): boolean {
  const slash = cidr.indexOf('/');
  if (slash < 0) return false;
  const net = cidr.slice(0, slash);
  const bits = Number(cidr.slice(slash + 1));
  if (!Number.isFinite(bits) || bits < 0 || bits > 32) return false;
  const ipInt = ipv4ToInt(ip);
  const netInt = ipv4ToInt(net);
  if (ipInt === null || netInt === null) return false;
  const mask = bits === 0 ? 0 : ((0xffffffff << (32 - bits)) >>> 0);
  return (ipInt & mask) === (netInt & mask);
}

/** Minimal IPv6 prefix match (enough for AWS published /32–/56 CloudFront and EC2 ranges). */
function expandIpv6(ip: string): bigint | null {
  const lower = ip.trim().toLowerCase();
  if (!lower.includes(':')) return null;
  let addr = lower;
  if (addr.includes('.')) {
    const lastColon = addr.lastIndexOf(':');
    if (lastColon < 0) return null;
    const v4 = ipv4ToInt(addr.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = (v4 >>> 16) & 0xffff;
    const lo = v4 & 0xffff;
    addr = `${addr.slice(0, lastColon)}:${hi.toString(16)}:${lo.toString(16)}`;
  }
  const sides = addr.split('::');
  if (sides.length > 2) return null;
  const head = sides[0] ? sides[0].split(':').filter(Boolean) : [];
  const tail = sides[1] ? sides[1].split(':').filter(Boolean) : [];
  const missing = 8 - head.length - tail.length;
  if (missing < 0) return null;
  const groups = [...head, ...Array(missing).fill('0'), ...tail];
  if (groups.length !== 8) return null;
  let out = 0n;
  for (const g of groups) {
    const v = BigInt(`0x${g}`);
    if (v < 0n || v > 0xffffn) return null;
    out = (out << 16n) + v;
  }
  return out;
}

function ipv6InCidr(ip: string, cidr: string): boolean {
  const slash = cidr.indexOf('/');
  if (slash < 0) return false;
  const bits = Number(cidr.slice(slash + 1));
  if (!Number.isFinite(bits) || bits < 0 || bits > 128) return false;
  const ipVal = expandIpv6(ip);
  const netVal = expandIpv6(cidr.slice(0, slash));
  if (ipVal === null || netVal === null) return false;
  if (bits === 0) return true;
  const shift = BigInt(128 - bits);
  return ipVal >> shift === netVal >> shift;
}

export function isRfc1918OrReservedIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return false;
  const a = (n >>> 24) & 0xff;
  const b = (n >>> 16) & 0xff;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

/** CloudFront/Amplify hop or non-public address; not a rate-limit viewer. */
export function isInfrastructureHop(ip: string): boolean {
  if (ip.includes(':')) {
    const lower = ip.toLowerCase();
    if (lower.startsWith('fe80:') || lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
    return isAwsHostedAddress(ip);
  }
  if (isRfc1918OrReservedIpv4(ip)) return true;
  return isAwsHostedAddress(ip);
}

export function isAwsHostedAddress(ip: string): boolean {
  const b = loadBundle();
  if (ip.includes(':')) {
    return b.ipv6_prefixes.some((p) => ipv6InCidr(ip, p.ipv6_prefix));
  }
  return b.prefixes.some((p) => ipv4InCidr(ip, p.ip_prefix));
}

/** Test hook: clear cached bundle */
export function _resetAwsIpBundleForTests(): void {
  bundle = null;
}