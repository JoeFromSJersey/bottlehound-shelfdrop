import { describe, expect, it, beforeEach } from 'vitest';
import {
  RATE_CONFIG,
  _memoryBucketCount,
  _resetMemoryRateLimitsForTests,
  checkExtractRateLimits,
  hashClientIdentity,
} from './rateLimit.js';

describe('rateLimit memory backend', () => {
  beforeEach(() => {
    _resetMemoryRateLimitsForTests();
    delete process.env.AMPLIFY_BACKEND_URL;
    delete process.env.SHELFDROP_EXTRACT_DAILY_CAP;
    delete process.env.SHELFDROP_EXTRACT_PER_MINUTE;
    delete process.env.SHELFDROP_EXTRACT_VISITOR_DAILY_CAP;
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

  it('enforces shared daily cap', async () => {
    process.env.SHELFDROP_EXTRACT_DAILY_CAP = '2';
    process.env.SHELFDROP_EXTRACT_PER_MINUTE = '100';
    process.env.SHELFDROP_EXTRACT_VISITOR_DAILY_CAP = '100';
    for (let i = 0; i < 2; i++) {
      await checkExtractRateLimits(`203.0.113.${i}`);
    }
    await expect(checkExtractRateLimits('203.0.113.99')).rejects.toMatchObject({
      status: 429,
      code: 'daily_cap',
    });
  });

  it('enforces per-visitor daily cap before shared daily', async () => {
    process.env.SHELFDROP_EXTRACT_VISITOR_DAILY_CAP = '2';
    process.env.SHELFDROP_EXTRACT_PER_MINUTE = '100';
    process.env.SHELFDROP_EXTRACT_DAILY_CAP = '100';
    const ip = '198.51.100.44';
    const ipHash = hashClientIdentity(ip);
    const globalId = `global:${new Date().toISOString().slice(0, 10)}`;

    await checkExtractRateLimits(ip);
    await checkExtractRateLimits(ip);
    expect(_memoryBucketCount('extract_daily', globalId, 86_400_000)).toBe(2);

    await expect(checkExtractRateLimits(ip)).rejects.toMatchObject({
      status: 429,
      code: 'visitor_daily_cap',
    });
    expect(_memoryBucketCount('extract_daily', globalId, 86_400_000)).toBe(2);

    await checkExtractRateLimits('203.0.113.55');
    expect(_memoryBucketCount('extract_daily', globalId, 86_400_000)).toBe(3);
  });
});