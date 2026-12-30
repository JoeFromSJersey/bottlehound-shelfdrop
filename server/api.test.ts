import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './index.js';
import { DEMO_SLUG } from './lib/demoSeed.js';

const app = createApp();

describe('public API', () => {
  it('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('GET /api/stores/:slug hides webhook secrets from public JSON', async () => {
    const res = await request(app).get(`/api/stores/${DEMO_SLUG}`);
    expect(res.status).toBe(200);
    expect(res.body.store.webhookSecret).toBeUndefined();
    expect(res.body.store.webhookUrl).toBeUndefined();
    expect(res.body.store.ownerId).toBeUndefined();
  });

  it('GET /api/stores/:slug/drops.json matches feed contract', async () => {
    const res = await request(app).get(`/api/stores/${DEMO_SLUG}/drops.json`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: expect.any(String),
      slug: DEMO_SLUG,
      city: expect.any(String),
      state: expect.any(String),
      updatedAt: expect.any(String),
      drops: expect.any(Array),
    });
    const drop = res.body.drops[0];
    expect(drop).toMatchObject({
      id: expect.any(String),
      bottleName: expect.any(String),
      distillery: expect.any(String),
      style: expect.any(String),
      proof: expect.any(String),
      ageStatement: expect.any(String),
      priceCents: expect.any(Number),
      status: expect.stringMatching(/in_stock|low_stock|sold_out/),
      updatedAt: expect.any(String),
    });
  });

  it('POST /api/extract uses mock without AWS creds', async () => {
    const res = await request(app)
      .post('/api/extract')
      .attach('photo', Buffer.from('fakejpeg'), { filename: 'tag.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('mock');
    expect(res.body.data.bottleName).toBeTruthy();
  });

  it('demo publish stores null price when none submitted', async () => {
    const list = await request(app).get(`/api/stores/${DEMO_SLUG}`);
    const storeId = list.body.store.id;
    const res = await request(app).post(`/api/me/stores/${storeId}/drops`).send({
      bottleName: 'No Tag Shelf Bottle',
      distillery: 'Fictional',
      style: 'Rye',
      proof: '90',
      ageStatement: 'NAS',
      priceCents: null,
    });
    expect(res.status).toBe(201);
    expect(res.body.drop.priceCents).toBeNull();
  });

  it('demo store allows status toggle without auth', async () => {
    const list = await request(app).get(`/api/stores/${DEMO_SLUG}`);
    const dropId = list.body.drops[0].id;
    const res = await request(app)
      .patch(`/api/me/drops/${dropId}/status`)
      .send({ status: 'low_stock' });
    expect(res.status).toBe(200);
    expect(res.body.drop.status).toBe('low_stock');
  });
});

afterAll(() => {
  // prevent open handle noise in some environments
});