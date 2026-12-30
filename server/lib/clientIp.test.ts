import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  clientIpFromXForwardedFor,
  getClientIp,
  parseIpToken,
  splitXForwardedFor,
  trustProxyHops,
  viewerIpFromAmplifyXffParts,
} from './clientIp.js';

describe('parseIpToken', () => {
  it('strips IPv4 source port from CloudFront-Viewer-Address shape', () => {
    expect(parseIpToken('203.0.113.50:12345')).toBe('203.0.113.50');
  });
});

describe('viewerIpFromAmplifyXffParts', () => {
  it('uses the first hop of the last four (viewer) when forged prefixes are prepended', () => {
    const viewer = '203.0.113.77';
    const tail = `${viewer}, 10.11.12.1, 10.11.12.2, 10.11.12.3`;
    const parts = splitXForwardedFor(`9.9.9.9, 8.8.8.8, ${tail}`);
    expect(viewerIpFromAmplifyXffParts(parts)).toBe(viewer);
  });
});

describe('clientIpFromXForwardedFor (Amplify-shaped chains)', () => {
  it('uses the fourth entry from the end (viewer), not forged leftmost entries', () => {
    const viewer = '203.0.113.77';
    const chain = `9.9.9.9, 8.8.8.8, ${viewer}, 10.11.12.1, 10.11.12.2, 10.11.12.3`;
    expect(clientIpFromXForwardedFor(chain, 4)).toBe(viewer);
    expect(clientIpFromXForwardedFor(`1.2.3.4, ${chain}`, 4)).toBe(viewer);
  });

  it('keeps the same viewer when only forged prefixes change', () => {
    const suffix = '203.0.113.77, 10.11.12.1, 10.11.12.2, 10.11.12.3';
    const a = clientIpFromXForwardedFor(`1.1.1.1, ${suffix}`, 4);
    const b = clientIpFromXForwardedFor(`2.2.2.2, 3.3.3.3, ${suffix}`, 4);
    expect(a).toBe('203.0.113.77');
    expect(b).toBe('203.0.113.77');
  });

  it('uses the last hop when the chain is shorter than four proxies', () => {
    expect(clientIpFromXForwardedFor('203.0.113.5', 4)).toBe('203.0.113.5');
    expect(clientIpFromXForwardedFor('203.0.113.5, 10.0.0.1', 4)).toBe('10.0.0.1');
  });
});

describe('getClientIp', () => {
  it('on deployed, uses last-four XFF tail for viewer and ignores forged CloudFront header', async () => {
    process.env.SHELFDROP_TRUST_PROXY_HOPS = '4';
    process.env.SHELFDROP_DEPLOYED = '1';
    const app = express();
    app.set('trust proxy', trustProxyHops());
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const chain = '203.0.113.77, 10.11.12.1, 10.11.12.2, 10.11.12.3';
    const res = await request(app)
      .get('/ip')
      .set('CloudFront-Viewer-Address', '1.2.3.4:9999')
      .set('X-Forwarded-For', `9.9.9.9, ${chain}`);

    expect(res.body.ip).toBe('203.0.113.77');
    delete process.env.SHELFDROP_TRUST_PROXY_HOPS;
    delete process.env.SHELFDROP_DEPLOYED;
  });

  it('matches viewer when only forged X-Forwarded-For prefixes differ (Amplify-shaped chain)', async () => {
    process.env.SHELFDROP_TRUST_PROXY_HOPS = '4';
    process.env.SHELFDROP_DEPLOYED = '1';
    const app = express();
    app.set('trust proxy', trustProxyHops());
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const suffix = '203.0.113.88, 10.11.12.1, 10.11.12.2, 10.11.12.3';
    const a = await request(app).get('/ip').set('X-Forwarded-For', `1.2.3.4, ${suffix}`);
    const b = await request(app).get('/ip').set('X-Forwarded-For', `5.6.7.8, ${suffix}`);

    expect(a.body.ip).toBe('203.0.113.88');
    expect(b.body.ip).toBe('203.0.113.88');
    delete process.env.SHELFDROP_TRUST_PROXY_HOPS;
    delete process.env.SHELFDROP_DEPLOYED;
  });
});