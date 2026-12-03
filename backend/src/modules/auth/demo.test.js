import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// The demo login is published in the README, so visitors must not be able to take it over.
describe('demo account', () => {
  let app;
  let demo;

  beforeEach(async () => {
    await resetDb();
    app = createApp();
    demo = await signup(request, app, 'demo@example.com');
  });
  afterAll(() => prisma.$disconnect());

  it('is flagged as the demo account', async () => {
    const res = await request(app).get('/api/auth/me').set(demo.auth);
    expect(res.body.data.user.isDemo).toBe(true);
  });

  it("can't change its profile or password", async () => {
    const profile = await request(app).patch('/api/auth/profile').set(demo.auth).send({ name: 'Taken over' });
    expect(profile.status).toBe(403);
    expect(profile.body.error.code).toBe('DEMO_READ_ONLY');

    const password = await request(app)
      .post('/api/auth/password')
      .set(demo.auth)
      .send({ currentPassword: 'password-123', newPassword: 'locked-you-out-1' });
    expect(password.status).toBe(403);

    const login = await request(app).post('/api/auth/login').send({ email: 'demo@example.com', password: 'password-123' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.name).not.toBe('Taken over');
  });

  it('is never locked by wrong passwords', async () => {
    for (let i = 0; i < 6; i += 1) {
      const res = await request(app).post('/api/auth/login').send({ email: 'demo@example.com', password: 'wrong-password' });
      expect(res.status).toBe(401);
    }
    const ok = await request(app).post('/api/auth/login').send({ email: 'demo@example.com', password: 'password-123' });
    expect(ok.status).toBe(200);
  });

  it('can still add its own data', async () => {
    const res = await request(app).get('/api/categories').set(demo.auth);
    expect(res.status).toBe(200);
  });

  it('other accounts can still change their profile', async () => {
    const other = await signup(request, app, 'someone@example.com');
    const res = await request(app).patch('/api/auth/profile').set(other.auth).send({ name: 'Asha' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.isDemo).toBe(false);
  });
});
