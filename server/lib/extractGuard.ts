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

export { checkExtractRateLimits as checkExtractRateLimit } from './rateLimit.js';