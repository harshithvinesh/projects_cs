import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// 1×1 transparent PNG, the smallest valid avatar
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('profile', () => {
  let app;
  let me;

  beforeEach(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'profile@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const patch = (body, auth = me.auth) => request(app).patch('/api/auth/profile').set(auth).send(body);

  it('updates name, username and photo, and /me shows them', async () => {
    const res = await patch({ name: 'Asha K.', username: 'asha', avatar: TINY_PNG });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ name: 'Asha K.', username: 'asha', avatar: TINY_PNG });
    const meRes = await request(app).get('/api/auth/me').set(me.auth);
    expect(meRes.body.data.user.avatar).toBe(TINY_PNG);

    const removed = await patch({ avatar: null });
    expect(removed.body.data.user.avatar).toBeNull();
  });

  it('rejects a non-image photo, an over-size photo, bad fields and an empty update', async () => {
    expect((await patch({ avatar: 'https://example.com/me.png' })).status).toBe(400);
    expect((await patch({ avatar: 'data:text/html;base64,PHNjcmlwdD4=' })).status).toBe(400);
    expect((await patch({ avatar: `data:image/png;base64,${'A'.repeat(290_000)}` })).status).toBe(400);
    expect((await patch({ username: 'a' })).status).toBe(400);
    expect((await patch({})).status).toBe(400);
  });

  it('needs a login, and the email cannot be changed here', async () => {
    expect((await request(app).patch('/api/auth/profile').send({ name: 'X' })).status).toBe(401);
    const res = await patch({ name: 'Still me', email: 'stolen@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('profile@example.com'); // unknown fields are dropped
  });
});
