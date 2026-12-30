const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;

export function assertExtractUpload(file: { size: number; mimetype?: string }): void {
  if (file.size > MAX_BYTES) {
    throw Object.assign(new Error('Image must be 5 MB or smaller.'), {
      status: 413,
      code: 'file_too_large',
    });
  }
  const mime = (file.mimetype || '').toLowerCase();
  if (!ALLOWED_MIME.has(mime)) {
    throw Object.assign(new Error('Upload a JPEG, PNG, or WebP photo.'), {
      status: 415,
      code: 'unsupported_type',
    });
  }
}

export function checkExtractRateLimit(ip: string): void {
  const key = ip || 'unknown';
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, b);
  }
  b.count += 1;
  if (b.count > MAX_PER_WINDOW) {
    throw Object.assign(new Error('Too many photo reads. Wait a minute and try again.'), {
      status: 429,
      code: 'rate_limited',
    });
  }
}