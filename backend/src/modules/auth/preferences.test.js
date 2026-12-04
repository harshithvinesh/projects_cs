import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('mood and effects preferences', () => {
  let app;
  beforeEach(async () => {
    await resetDb();
    app = createApp();
  });
  afterAll(() => prisma.$disconnect());

  const me = async (auth) => (await request(app).get('/api/auth/me').set(auth)).body.data.user;
  const save = (auth, body) => request(app).patch('/api/auth/preferences').set(auth).send(body);

  it('new users start on Classic with effects on, not chosen', async () => {
    const { auth } = await signup(request, app, 'new@example.com');
    expect(await me(auth)).toMatchObject({ mood: 'CLASSIC', effects: true, moodChosenAt: null });
  });

  it('saving a mood sets moodChosenAt', async () => {
    const { auth } = await signup(request, app, 'rain@example.com');
    const res = await save(auth, { mood: 'RAINY' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.mood).toBe('RAINY');
    expect(new Date(res.body.data.user.moodChosenAt).getTime()).not.toBeNaN();
    expect(await me(auth)).toMatchObject({ mood: 'RAINY' });
  });

  it('effects alone leaves moodChosenAt empty', async () => {
    const { auth } = await signup(request, app, 'fx@example.com');
    const res = await save(auth, { effects: false });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ effects: false, moodChosenAt: null, mood: 'CLASSIC' });
  });

  it('rejects an unknown mood and an empty body', async () => {
    const { auth } = await signup(request, app, 'bad@example.com');
    const bad = await save(auth, { mood: 'STORMY' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect((await save(auth, {})).status).toBe(400);
  });

  it('needs a login', async () => {
    expect((await request(app).patch('/api/auth/preferences').send({ mood: 'RAINY' })).status).toBe(401);
  });

  it("the demo account can't save", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    const res = await save(demo.auth, { mood: 'SUNNY' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_READ_ONLY');
  });
});
