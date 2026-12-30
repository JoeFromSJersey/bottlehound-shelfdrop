import { createHmac } from 'node:crypto';
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { isDeployedRuntime } from './runtime.js';

type MemBucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, MemBucket>();

function envInt(name: string, fallback: number): number {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export const RATE_CONFIG = {
  extractPerMinute: () => envInt('SHELFDROP_EXTRACT_PER_MINUTE', 12),
  extractDailyCap: () => envInt('SHELFDROP_EXTRACT_DAILY_CAP', 500),
  demoPublishPerHour: () => envInt('SHELFDROP_DEMO_PUBLISH_PER_HOUR', 20),
  demoTogglePerMinute: () => envInt('SHELFDROP_DEMO_TOGGLE_PER_MINUTE', 60),
  demoResetPerHour: () => envInt('SHELFDROP_DEMO_RESET_PER_HOUR', 10),
};

function rateLimitSecret(): string {
  return (
    process.env.SHELFDROP_RATE_LIMIT_SECRET ||
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ||
    'shelfdrop-local-rate-limit'
  );
}

function hashIp(ip: string): string {
  return createHmac('sha256', rateLimitSecret()).update(ip).digest('hex').slice(0, 32);
}

/** Hashed bucket id used for Postgres rate counters (diag only; not reversible). */
export function hashClientIdentity(ip: string): string {
  return hashIp(ip);
}

function windowKey(windowMs: number, now = Date.now()): string {
  const slot = Math.floor(now / windowMs);
  return String(slot);
}

function memoryBump(key: string, windowMs: number, max: number, message: string, code: string): void {
  const now = Date.now();
  let b = memoryBuckets.get(key);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + windowMs };
    memoryBuckets.set(key, b);
  }
  b.count += 1;
  if (b.count > max) {
    throw Object.assign(new Error(message), { status: 429, code });
  }
}

async function postgresBump(
  scope: string,
  bucketId: string,
  windowMs: number,
  max: number,
  message: string,
  code: string,
  failClosed: boolean,
  unavailableMessage: string,
): Promise<void> {
  const now = Date.now();
  const wKey = windowKey(windowMs, now);
  const expiresAt = new Date(now + windowMs + 60_000).toISOString();
  try {
    const admin = createClientFromEnv({ awsCredentialsProvider: fromNodeProviderChain() });
    const { data, error } = await admin.rpc('shelfdrop_rate_limit_bump', {
      p_scope: scope,
      p_bucket_id: bucketId,
      p_window_key: wKey,
      p_expires_at: expiresAt,
    });
    if (error) throw new Error(error.message);
    const count = typeof data === 'number' ? data : Number(data);
    if (count > max) {
      throw Object.assign(new Error(message), { status: 429, code });
    }
  } catch (err) {
    if (isHttpish(err, 429)) throw err;
    if (failClosed || isDeployedRuntime()) {
      throw Object.assign(new Error(unavailableMessage), {
        status: 503,
        code: 'rate_limit_unavailable',
      });
    }
    memoryBump(`${scope}:${bucketId}:${wKey}`, windowMs, max, message, code);
  }
}

function isHttpish(err: unknown, status: number): boolean {
  return (
    Boolean(err && typeof err === 'object' && 'status' in err) &&
    (err as { status: number }).status === status
  );
}

async function bump(
  scope: string,
  bucketId: string,
  windowMs: number,
  max: number,
  message: string,
  code: string,
  opts: { failClosed?: boolean; usePostgres: boolean; unavailableMessage: string },
): Promise<void> {
  if (opts.usePostgres && process.env.AMPLIFY_BACKEND_URL) {
    await postgresBump(
      scope,
      bucketId,
      windowMs,
      max,
      message,
      code,
      Boolean(opts.failClosed),
      opts.unavailableMessage,
    );
    return;
  }
  memoryBump(`${scope}:${bucketId}:${windowKey(windowMs)}`, windowMs, max, message, code);
}

export async function checkExtractRateLimits(clientIp: string): Promise<void> {
  const ipHash = hashIp(clientIp);
  const usePg = Boolean(process.env.AMPLIFY_BACKEND_URL);
  await bump(
    'extract',
    ipHash,
    60_000,
    RATE_CONFIG.extractPerMinute(),
    'Too many photo reads. Wait a minute and try again.',
    'rate_limited',
    {
      failClosed: true,
      usePostgres: usePg,
      unavailableMessage: 'Rate limiting is temporarily unavailable. Photo reads are paused.',
    },
  );
  await bump(
    'extract_daily',
    `global:${new Date().toISOString().slice(0, 10)}`,
    86_400_000,
    RATE_CONFIG.extractDailyCap(),
    'Daily photo-read limit reached for this app. Try again tomorrow or enter details by hand.',
    'daily_cap',
    {
      failClosed: true,
      usePostgres: usePg,
      unavailableMessage: 'Daily photo-read cap is temporarily unavailable. Try again later.',
    },
  );
}

export async function checkDemoPublishRate(clientIp: string): Promise<void> {
  const ipHash = hashIp(clientIp);
  const usePg = Boolean(process.env.AMPLIFY_BACKEND_URL);
  await bump(
    'demo_publish',
    ipHash,
    3_600_000,
    RATE_CONFIG.demoPublishPerHour(),
    'Demo shelf publish limit reached. Try again later.',
    'demo_rate_limited',
    {
      usePostgres: usePg,
      unavailableMessage: 'Demo publish limits are temporarily unavailable. Try again later.',
    },
  );
}

export async function checkDemoToggleRate(clientIp: string): Promise<void> {
  const ipHash = hashIp(clientIp);
  const usePg = Boolean(process.env.AMPLIFY_BACKEND_URL);
  await bump(
    'demo_toggle',
    ipHash,
    60_000,
    RATE_CONFIG.demoTogglePerMinute(),
    'Too many demo stock toggles. Slow down a moment.',
    'demo_rate_limited',
    {
      usePostgres: usePg,
      unavailableMessage: 'Demo stock toggle limits are temporarily unavailable. Try again later.',
    },
  );
}

export async function checkDemoResetRate(clientIp: string): Promise<void> {
  const ipHash = hashIp(clientIp);
  const usePg = Boolean(process.env.AMPLIFY_BACKEND_URL);
  await bump(
    'demo_reset',
    ipHash,
    3_600_000,
    RATE_CONFIG.demoResetPerHour(),
    'Demo reset limit reached. Try again later.',
    'demo_rate_limited',
    {
      usePostgres: usePg,
      unavailableMessage: 'Demo reset limits are temporarily unavailable. Try again later.',
    },
  );
}

/** Test helper */
export function _resetMemoryRateLimitsForTests(): void {
  memoryBuckets.clear();
}