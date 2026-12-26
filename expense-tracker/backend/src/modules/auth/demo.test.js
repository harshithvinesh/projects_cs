import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';
import { refreshDemo } from '../../../prisma/seed.js';

// The demo login is public, so visitors may use it freely but must not be able to take it over.
describe('demo account', () => {
  let app;
  let demo;

  beforeEach(async () => {
    await resetDb();
    app = createApp();
    demo = await signup(request, app, 'demo@example.com');
  });
  afterAll(() => prisma.$disconnect());

  it('logs in via POST /api/auth/demo with an httpOnly cookie and is flagged as demo', async () => {
    const login = await request(app).post('/api/auth/demo').send({});
    expect(login.status).toBe(200);
    expect(login.body.data.token).toBeUndefined();
    const cookie = login.headers['set-cookie'].find((c) => c.startsWith('token='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api/);

    const res = await request(app).get('/api/auth/me').set(demo.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.user.isDemo).toBe(true);
  });

  it("can't change its profile or mood preferences", async () => {
    const profile = await request(app).patch('/api/auth/profile').set(demo.auth).send({ name: 'Taken over' });
    expect(profile.status).toBe(403);
    expect(profile.body.error.code).toBe('DEMO_READ_ONLY');

    const prefs = await request(app).patch('/api/auth/preferences').set(demo.auth).send({ mood: 'RAINY' });
    expect(prefs.status).toBe(403);
    expect(prefs.body.error.code).toBe('DEMO_READ_ONLY');
  });

  it('can still read its own data', async () => {
    const res = await request(app).get('/api/categories').set(demo.auth);
    expect(res.status).toBe(200);
  });

  it('is filled again once it is a day old, and visitors stay logged in', async () => {
    const clients = async () => (await request(app).get('/api/clients').set(demo.auth)).body.data;
    await refreshDemo();
    expect(await clients()).toHaveLength(0); // made just now, so left alone

    await prisma.user.updateMany({ data: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } });
    await refreshDemo();
    expect(await clients()).toHaveLength(6);
  });

  it('is not created on a server that has none', async () => {
    await resetDb();
    await refreshDemo();
    expect(await prisma.user.count()).toBe(0);
  });

  it('other accounts can still change their profile', async () => {
    const other = await signup(request, app, 'someone@example.com');
    const res = await request(app).patch('/api/auth/profile').set(other.auth).send({ name: 'Asha' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.isDemo).toBe(false);
  });
});
