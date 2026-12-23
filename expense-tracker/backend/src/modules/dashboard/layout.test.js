import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const item = (id, x, y, w, h) => ({ id, x, y, w, h });
const LAYOUT = { v: 1, desktop: [item('earned', 0, 0, 4, 2), item('bars', 4, 0, 8, 4)], phone: null };

// Each account keeps its own Overview layout (spec: docs/superpowers/specs/2026-12-04-editable-overview-design.md §5.5).
describe('dashboard layout', () => {
  let app;
  let me;
  let other;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'me@example.com');
    other = await signup(request, app, 'other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  it('returns null when nothing is saved', async () => {
    const res = await request(app).get('/api/dashboard/layout').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });

  it('saves and returns the layout', async () => {
    const put = await request(app).put('/api/dashboard/layout').set(me.auth).send(LAYOUT);
    expect(put.status).toBe(200);
    expect(put.body.data).toEqual(LAYOUT);
    const get = await request(app).get('/api/dashboard/layout').set(me.auth);
    expect(get.body.data).toEqual(LAYOUT);
  });

  it('accepts a v2 layout with the budget card, and still a v1 one from an older tab', async () => {
    const v2 = { v: 2, desktop: [item('budget', 0, 0, 12, 3), item('earned', 0, 3, 4, 2)], phone: ['budget', 'earned'] };
    const put = await request(app).put('/api/dashboard/layout').set(me.auth).send(v2);
    expect(put.status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v2);
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(LAYOUT)).status).toBe(200);
  });

  it('rejects bad layouts', async () => {
    const bad = [
      { ...LAYOUT, desktop: [item('runway', 0, 0, 4, 2)] },
      { ...LAYOUT, desktop: [item('earned', 0, 0, 4, 2), item('earned', 4, 0, 4, 2)] },
      { ...LAYOUT, desktop: [item('earned', 10, 0, 4, 2)] },
      { ...LAYOUT, desktop: [item('earned', 0, 0, 4, 13)] },
      { ...LAYOUT, v: 8 },
      { ...LAYOUT, phone: ['earned'] },
      { ...LAYOUT, desktop: Array.from({ length: 31 }, (_, i) => item('earned', 0, i, 4, 1)) },
    ];
    for (const body of bad) {
      const res = await request(app).put('/api/dashboard/layout').set(me.auth).send(body);
      expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('accepts a v3 layout with the target card', async () => {
    const v3 = { v: 3, desktop: [item('target', 0, 0, 12, 2)], phone: null };
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(v3)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v3);
  });

  it('accepts a v4 layout with the Saving for card', async () => {
    const v4 = { v: 4, desktop: [item('target', 0, 0, 12, 3), item('saving', 0, 3, 12, 3)], phone: null };
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(v4)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v4);
  });

  it('accepts a v7 layout with the work card', async () => {
    const v7 = { v: 7, desktop: [item('work', 0, 0, 12, 5)], phone: ['work'] };
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(v7)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v7);
  });

  it('accepts a v5 layout with the Subscriptions card', async () => {
    const v5 = { v: 5, desktop: [item('subs', 0, 0, 12, 6)], phone: ['subs'] };
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(v5)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v5);
  });

  it('accepts a v6 layout with the Loans card', async () => {
    const v6 = { v: 6, desktop: [item('loans', 0, 0, 12, 6)], phone: ['loans'] };
    expect((await request(app).put('/api/dashboard/layout').set(me.auth).send(v6)).status).toBe(200);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(v6);
  });

  it('accepts the TDS widget', async () => {
    const res = await request(app)
      .put('/api/dashboard/layout')
      .set(me.auth)
      .send({ v: 1, desktop: [item('tds', 0, 0, 4, 3)], phone: null });
    expect(res.status).toBe(200);
  });

  it('keeps layouts per user', async () => {
    await request(app).put('/api/dashboard/layout').set(me.auth).send(LAYOUT);
    expect((await request(app).get('/api/dashboard/layout').set(other.auth)).body.data).toBeNull();

    const theirs = { v: 1, desktop: [item('todo', 0, 0, 6, 3)], phone: ['todo'] };
    await request(app).put('/api/dashboard/layout').set(other.auth).send(theirs);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toEqual(LAYOUT);
    expect((await request(app).get('/api/dashboard/layout').set(other.auth)).body.data).toEqual(theirs);
  });

  it('resets to default', async () => {
    await request(app).put('/api/dashboard/layout').set(me.auth).send(LAYOUT);
    const del = await request(app).delete('/api/dashboard/layout').set(me.auth);
    expect(del.status).toBe(204);
    expect((await request(app).get('/api/dashboard/layout').set(me.auth)).body.data).toBeNull();
  });

  it('needs a login', async () => {
    expect((await request(app).get('/api/dashboard/layout')).status).toBe(401);
  });

  it("demo account can't save", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    const put = await request(app).put('/api/dashboard/layout').set(demo.auth).send(LAYOUT);
    expect(put.status).toBe(403);
    expect(put.body.error.code).toBe('DEMO_READ_ONLY');
    const del = await request(app).delete('/api/dashboard/layout').set(demo.auth);
    expect(del.status).toBe(403);
    expect(del.body.error.code).toBe('DEMO_READ_ONLY');
    const get = await request(app).get('/api/dashboard/layout').set(demo.auth);
    expect(get.status).toBe(200);
    expect(get.body.data).toBeNull();
  });
});
