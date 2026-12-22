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

describe('roles', () => {
  let app;
  beforeEach(async () => {
    await resetDb();
    app = createApp();
  });
  afterAll(() => prisma.$disconnect());

  const me = async (auth) => (await request(app).get('/api/auth/me').set(auth)).body.data.user;
  const save = (auth, body) => request(app).patch('/api/auth/preferences').set(auth).send(body);
  const categoryNames = async (auth) => (await request(app).get('/api/categories').set(auth)).body.data.map((c) => c.name);

  it('new users have no roles and have not been asked', async () => {
    const { auth } = await signup(request, app, 'new@example.com');
    expect(await me(auth)).toMatchObject({ roles: [], rolesChosenAt: null, clientsOn: null });
  });

  it('saves several roles, adds their income categories once, and leaves the mood alone', async () => {
    const { auth } = await signup(request, app, 'both@example.com');
    const res = await save(auth, { roles: ['STUDENT', 'SALARIED'] });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ roles: ['STUDENT', 'SALARIED'], moodChosenAt: null });
    expect(new Date(res.body.data.user.rolesChosenAt).getTime()).not.toBeNaN();

    await save(auth, { roles: [] });
    await save(auth, { roles: ['STUDENT', 'SALARIED'] });
    const names = await categoryNames(auth);
    expect(names.filter((n) => n === 'Salary')).toHaveLength(1);
    expect(names.filter((n) => n === 'Pocket money')).toHaveLength(1);
    expect(names).toContain('Consulting'); // nothing is taken away
  });

  it('does not bring back a deleted category when another role changes', async () => {
    const { auth } = await signup(request, app, 'gone@example.com');
    await save(auth, { roles: ['STUDENT'] });
    const { body } = await request(app).get('/api/categories').set(auth);
    const gone = await request(app).delete(`/api/categories/${body.data.find((c) => c.name === 'Pocket money').id}?confirm=true`).set(auth);
    expect(gone.status).toBe(204);
    await save(auth, { roles: ['STUDENT', 'FREELANCER'] });
    expect(await categoryNames(auth)).not.toContain('Pocket money');
  });

  it('skipping saves no roles and marks the question answered', async () => {
    const { auth } = await signup(request, app, 'skip@example.com');
    const res = await save(auth, { roles: [] });
    expect(res.status).toBe(200);
    expect(res.body.data.user.roles).toEqual([]);
    expect(res.body.data.user.rolesChosenAt).not.toBeNull();
  });

  it('keeps Clients on for someone who already has clients', async () => {
    const { auth } = await signup(request, app, 'had@example.com');
    const other = await signup(request, app, 'other@example.com');
    await request(app).post('/api/clients').set(auth).send({ name: 'Asha Test' });
    expect((await save(auth, { roles: ['STUDENT'] })).body.data.user.clientsOn).toBe(true);
    // another account's clients don't count
    expect((await save(other.auth, { roles: ['STUDENT'] })).body.data.user.clientsOn).toBeNull();
  });

  it('the Clients switch lasts until the freelancer role is added', async () => {
    const { auth } = await signup(request, app, 'switch@example.com');
    await save(auth, { roles: ['STUDENT'] });
    const on = await save(auth, { clientsOn: true });
    expect(on.status).toBe(200);
    expect(on.body.data.user).toMatchObject({ clientsOn: true, roles: ['STUDENT'] });
    expect((await save(auth, { roles: ['STUDENT', 'SALARIED'] })).body.data.user.clientsOn).toBe(true);
    await save(auth, { clientsOn: false });
    expect((await save(auth, { roles: ['STUDENT', 'FREELANCER'] })).body.data.user.clientsOn).toBeNull();
  });

  it('rejects an unknown role, a repeated role and a bad switch', async () => {
    const { auth } = await signup(request, app, 'bad@example.com');
    for (const body of [{ roles: ['PIRATE'] }, { roles: ['STUDENT', 'STUDENT'] }, { roles: 'STUDENT' }, { clientsOn: 'yes' }]) {
      const res = await save(auth, body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it("the demo account can't save roles", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    expect((await save(demo.auth, { roles: ['STUDENT'] })).status).toBe(403);
  });
});
