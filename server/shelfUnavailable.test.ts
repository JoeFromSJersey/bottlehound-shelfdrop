import { describe, expect, it } from 'vitest';
import { ServiceUnavailableError } from './lib/serviceErrors.js';
import { isDeployedRuntime } from './lib/runtime.js';

describe('deployed data policy', () => {
  it('marks deployed runtime when SHELFDROP_DEPLOYED=1', () => {
    const prevDeployed = process.env.SHELFDROP_DEPLOYED;
    const prevMock = process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR;
    delete process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR;
    process.env.SHELFDROP_DEPLOYED = '1';
    expect(isDeployedRuntime()).toBe(true);
    process.env.SHELFDROP_DEPLOYED = prevDeployed;
    process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR = prevMock;
  });

  it('ServiceUnavailableError maps to 503', () => {
    const err = new ServiceUnavailableError();
    expect(err.status).toBe(503);
    expect(err.code).toBe('service_unavailable');
  });
});