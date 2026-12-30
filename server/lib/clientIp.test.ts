import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { getClientIp } from './clientIp.js';

describe('getClientIp', () => {
  it('prefers CloudFront-Viewer-Address over forged X-Forwarded-For', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const res = await request(app)
      .get('/ip')
      .set('CloudFront-Viewer-Address', '203.0.113.50:12345')
      .set('X-Forwarded-For', '1.2.3.4, 5.6.7.8');

    expect(res.body.ip).toBe('203.0.113.50');
  });

  it('does not treat client-supplied X-Forwarded-For as identity without CloudFront header', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.get('/ip', (req, res) => res.json({ ip: getClientIp(req) }));

    const res = await request(app).get('/ip').set('X-Forwarded-For', '1.2.3.4');

    expect(res.body.ip).not.toBe('1.2.3.4');
  });
});