import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from './index.js';

const resolveAuthUser = vi.fn();

vi.mock('./lib/authSession.js', () => ({
  resolveAuthUser: (...args: unknown[]) => resolveAuthUser(...args),
}));

const app = createApp();

describe('owner drop edit/delete', () => {
  beforeEach(() => {
    resolveAuthUser.mockReset();
  });

  it('refuses a second account editing a private drop', async () => {
    const list = await request(app).get('/api/stores/pine-barrens-spirits');
    expect(list.status).toBe(200);

    resolveAuthUser.mockResolvedValue({ id: 'user-a', email: 'a@test.com' });
    const storeRes = await request(app).post('/api/me/stores').send({
      name: 'Test Spirits',
      slug: `test-${Date.now()}`,
      city: 'X',
      state: 'NJ',
    });
    expect(storeRes.status).toBe(201);
    const storeId = storeRes.body.store.id as string;

    const dropRes = await request(app).post(`/api/me/stores/${storeId}/drops`).send({
      bottleName: 'Edit Me',
      distillery: 'D',
      style: 'Bourbon',
      proof: '90',
      ageStatement: 'NAS',
      priceCents: 4999,
    });
    expect(dropRes.status).toBe(201);
    const dropId = dropRes.body.drop.id as string;

    resolveAuthUser.mockResolvedValue({ id: 'user-b', email: 'b@test.com' });
    const patch = await request(app)
      .patch(`/api/me/drops/${dropId}`)
      .send({ bottleName: 'Hacked', priceCents: null });
    expect(patch.status).toBe(403);

    resolveAuthUser.mockResolvedValue({ id: 'user-a', email: 'a@test.com' });
    const ok = await request(app)
      .patch(`/api/me/drops/${dropId}`)
      .send({ bottleName: 'Updated', priceCents: null });
    expect(ok.status).toBe(200);
    expect(ok.body.drop.priceCents).toBeNull();

    const del = await request(app).delete(`/api/me/drops/${dropId}`);
    expect(del.status).toBe(200);
  });
});