const WINDOW_MS = 60 * 60 * 1000;
const MAX_DEMO_DROPS_PER_HOUR = 20;

interface Bucket {
  count: number;
  resetAt: number;
}

const demoPublishBuckets = new Map<string, Bucket>();

const LIMITS = {
  bottleName: 120,
  distillery: 120,
  style: 80,
  proof: 32,
  ageStatement: 40,
} as const;

export function assertDemoPublishFields(body: {
  bottleName?: string;
  distillery?: string;
  style?: string;
  proof?: string;
  ageStatement?: string;
}): void {
  if (!body.bottleName?.trim()) {
    throw Object.assign(new Error('bottleName required'), { status: 400, code: 'invalid_drop' });
  }
  if (body.bottleName.length > LIMITS.bottleName) {
    throw Object.assign(new Error('Bottle name is too long.'), { status: 400, code: 'invalid_drop' });
  }
  for (const [key, max] of Object.entries(LIMITS) as Array<[keyof typeof LIMITS, number]>) {
    const val = body[key];
    if (typeof val === 'string' && val.length > max) {
      throw Object.assign(new Error(`${key} is too long.`), { status: 400, code: 'invalid_drop' });
    }
  }
}

export function checkDemoPublishRate(ip: string): void {
  const key = ip || 'unknown';
  const now = Date.now();
  let b = demoPublishBuckets.get(key);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + WINDOW_MS };
    demoPublishBuckets.set(key, b);
  }
  b.count += 1;
  if (b.count > MAX_DEMO_DROPS_PER_HOUR) {
    throw Object.assign(new Error('Demo shelf publish limit reached. Try again later.'), {
      status: 429,
      code: 'demo_rate_limited',
    });
  }
}