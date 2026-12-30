import { describe, expect, it, beforeEach } from 'vitest';
import {
  RATE_CONFIG,
  _resetMemoryRateLimitsForTests,
  checkExtractRateLimits,
} from './rateLimit.js';

describe('rateLimit memory backend', () => {
  beforeEach(() => {
    _resetMemoryRateLimitsForTests();
    delete process.env.AMPLIFY_BACKEND_URL;
  });

  it('shares counters for the same hashed identity', async () => {
    const max = RATE_CONFIG.extractPerMinute();
    for (let i = 0; i < max; i++) {
      await checkExtractRateLimits('198.51.100.1');
    }
    await expect(checkExtractRateLimits('198.51.100.1')).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
    });
  });

  it('enforces daily cap', async () => {
    process.env.SHELFDROP_EXTRACT_DAILY_CAP = '2';
    process.env.SHELFDROP_EXTRACT_PER_MINUTE = '100';
    for (let i = 0; i < 2; i++) {
      await checkExtractRateLimits(`203.0.113.${i}`);
    }
    await expect(checkExtractRateLimits('203.0.113.99')).rejects.toMatchObject({
      status: 429,
      code: 'daily_cap',
    });
    delete process.env.SHELFDROP_EXTRACT_DAILY_CAP;
    delete process.env.SHELFDROP_EXTRACT_PER_MINUTE;
  });
});