import { afterAll, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  clientIpFromXForwardedFor,
  getClientIp,
  parseIpToken,
  splitXForwardedFor,
  viewerIpFromAmplifyXffParts,
  viewerIpFromXffPartsSkippingAws,
} from './clientIp.js';
import { isInfrastructureHop } from './awsIpRanges.js';

describe('parseIpToken', () => {
  it('strips IPv4 source port from CloudFront-Viewer-Address shape', () => {
    expect(parseIpToken('203.0.113.50:12345')).toBe('203.0.113.50');
  });
});

/** Fake infra map (real chains use bundled ip-ranges + RFC1918 skip). */
const fakeInfra = (ip: string) => ip.startsWith('10.') || ip.startsWith('52.') || ip === '13.32.0.1';

describe('viewerIpFromXffPartsSkippingAws', () => {
  it('picks rightmost non-AWS hop (stable when left-side forgery varies)', () => {
    const viewer = '198.51.100.44';
    const tail = `${viewer}, 52.84.0.11, 10.20.30.1, 10.20.30.2`;
    const a = splitXForwardedFor(`1.1.1.1, ${tail}`);
    const b = splitXForwardedFor(`9.9.9.9, 8.8.8.8, 7.7.7.7, ${tail}`);
    expect(viewerIpFromXffPartsSkippingAws(a, fakeInfra)).toBe(viewer);
    expect(viewerIpFromXffPartsSkippingAws(b, fakeInfra)).toBe(viewer);
  });

  it('matches captured-style chain: varying AWS tail length, same viewer', () => {
    const viewer = '203.0.113.201';
    const chainA = `${viewer}, 13.32.0.1, 10.11.12.1`;
    const chainB = `5.6.7.8, ${viewer}, 52.216.1.1, 10.0.0.1, 10.0.0.2`;
    expect(viewerIpFromXffPartsSkippingAws(splitXForwardedFor(chainA), fakeInfra)).toBe(viewer);
    expect(viewerIpFromXffPartsSkippingAws(splitXForwardedFor(chainB), fakeInfra)).toBe(viewer);
  });
});

describe('clientIpFromXForwardedFor (legacy hop offset)', () => {
  it('uses the fourth entry from the end when chain length is fixed', () => {
    const viewer = '203.0.113.77';
    const chain = `9.9.9.9, 8.8.8.8, ${viewer}, 10.11.12.1, 10.11.12.2, 10.11.12.3`;
    expect(clientIpFromXForwardedFor(chain, 4)).toBe(viewer);
  });
});

describe('getClientIp on deployed (AWS skip walk)', () => {
  const envBackup = { ...process.env };

  it('ignores forged CloudFront-Viewer-Address and uses XFF walk', async () => {
    process.env.SHELFDROP_TRUST_PROXY_HOPS = '4';
    process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR = '0';
    process.env.AMPLIFY_BACKEND_URL = 'https://test.backend.amplify.app';
    const app = express();
    app.set('trust proxy', 4);
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const viewer = '198.51.100.55';
    const chain = `1.2.3.4, ${viewer}, 13.32.0.1, 10.20.30.1`;
    const res = await request(app)
      .get('/ip')
      .set('CloudFront-Viewer-Address', '9.9.9.9:1234')
      .set('X-Real-IP', '8.8.8.8')
      .set('X-Forwarded-For', chain);

    const fromWalk = viewerIpFromXffPartsSkippingAws(splitXForwardedFor(chain), isInfrastructureHop);
    expect(res.body.ip).toBe(fromWalk);
    expect(res.body.ip).toBe(viewer);
  });

  it('uses CloudFront-Viewer-Address when it matches XFF[0] even on AWS edge/NAT', async () => {
    process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR = '0';
    process.env.AMPLIFY_BACKEND_URL = 'https://test.backend.amplify.app';
    const app = express();
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const edge = '3.41.214.98';
    const chain = `${edge}, 15.158.41.82, 10.2.74.61, 52.3.8.126`;
    const res = await request(app)
      .get('/ip')
      .set('CloudFront-Viewer-Address', `${edge}:9846`)
      .set('X-Forwarded-For', chain);

    expect(res.body.ip).toBe(edge);
  });

  it('uses leftmost public XFF hop on Amplify (residential viewer)', async () => {
    process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR = '0';
    process.env.AMPLIFY_BACKEND_URL = 'https://test.backend.amplify.app';
    const app = express();
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const viewer = '198.51.100.70';
    const chain = `${viewer}, 15.158.41.82, 10.2.74.61, 52.3.8.126`;
    const res = await request(app)
      .get('/ip')
      .set('CloudFront-Viewer-Address', `${viewer}:12345`)
      .set('X-Forwarded-For', chain);

    expect(res.body.ip).toBe(viewer);
  });

  it('stable when only forged X-Forwarded-For prefixes differ', async () => {
    process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR = '0';
    process.env.AMPLIFY_BACKEND_URL = 'https://test.backend.amplify.app';
    const app = express();
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const viewer = '203.0.113.88';
    const suffix = `${viewer}, 13.32.0.1, 10.11.12.1`;
    const a = await request(app).get('/ip').set('X-Forwarded-For', `1.2.3.4, ${suffix}`);
    const b = await request(app).get('/ip').set('X-Forwarded-For', `5.6.7.8, ${suffix}`);

    expect(a.body.ip).toBe(viewer);
    expect(b.body.ip).toBe(viewer);
  });

  afterAll(() => {
    process.env = envBackup;
  });
});

describe('viewerIpFromAmplifyXffParts (deprecated)', () => {
  it('still documented for regressions', () => {
    const viewer = '203.0.113.77';
    const tail = `${viewer}, 10.11.12.1, 10.11.12.2, 10.11.12.3`;
    const parts = splitXForwardedFor(`9.9.9.9, ${tail}`);
    expect(viewerIpFromAmplifyXffParts(parts)).toBe(viewer);
  });
});