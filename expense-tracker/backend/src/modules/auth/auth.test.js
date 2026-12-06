import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createApp, prisma, resetDb, authFrom, awayFromMinuteEdge } from '../../../tests/helpers.js';

const user = { email: 'Asha@Example.com', password: 'correct-horse-1' };

describe('auth', () => {
  let app;

  beforeEach(async () => {
    await resetDb();
    app = createApp(); // fresh rate-limit counters per test
  });
  afterAll(() => prisma.$disconnect());

  it('registers a user, lowercases email, hides the password, creates default categories', async () => {
    const res = await request(app).post('/api/auth/register').send(user);

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('asha@example.com');
    // Only a yes/no flag about the password is public: never the hash or the password itself.
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(res.body.data.user).not.toHaveProperty('password');
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/); // bcrypt hash prefix
    expect(JSON.stringify(res.body)).not.toContain(user.password);
    expect(res.body.data.user.hasPassword).toBe(true);

    const saved = await prisma.user.findUnique({ where: { email: 'asha@example.com' } });
    expect(saved.passwordHash).not.toBe(user.password);
    expect(saved.passwordHash.startsWith('$2')).toBe(true);
    const categories = await prisma.category.count({ where: { userId: saved.id } });
    expect(categories).toBe(10);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(user);
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid input with field details instead of crashing', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['body.email', 'body.password']));
  });

  it('rejects a missing body (used to crash with a 500)', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    expect(res.status).toBe(400);
  });

  it('logs in with an httpOnly cookie (token never in the body) that works on /me', async () => {
    await request(app).post('/api/auth/register').send(user);
    const login = await request(app).post('/api/auth/login').send(user);

    expect(login.status).toBe(200);
    expect(login.body.data.token).toBeUndefined();
    const cookie = login.headers['set-cookie'].find((c) => c.startsWith('token='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api/);

    const me = await request(app).get('/api/auth/me').set(authFrom(login));
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('asha@example.com');
  });

  it('logout clears the cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('token='));
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('ignores a Bearer header — only the cookie counts', async () => {
    await request(app).post('/api/auth/register').send(user);
    const login = await request(app).post('/api/auth/login').send(user);
    const token = authFrom(login).Cookie.slice('token='.length);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('hashes new passwords at bcrypt cost 10', async () => {
    await request(app).post('/api/auth/register').send(user);
    const saved = await prisma.user.findUnique({ where: { email: 'asha@example.com' } });
    expect(bcrypt.getRounds(saved.passwordHash)).toBe(10);
  });

  it('upgrades an older cost-12 hash to cost 10 on a successful login, and the password still works', async () => {
    await request(app).post('/api/auth/register').send(user);
    const oldHash = await bcrypt.hash(user.password, 12);
    await prisma.user.update({ where: { email: 'asha@example.com' }, data: { passwordHash: oldHash } });

    const login = await request(app).post('/api/auth/login').send(user);
    expect(login.status).toBe(200);
    const saved = await prisma.user.findUnique({ where: { email: 'asha@example.com' } });
    expect(bcrypt.getRounds(saved.passwordHash)).toBe(10);
    expect(await bcrypt.compare(user.password, saved.passwordHash)).toBe(true);
    expect((await request(app).post('/api/auth/login').send(user)).status).toBe(200);
  });

  it('leaves an older hash alone after a wrong password', async () => {
    await request(app).post('/api/auth/register').send(user);
    const oldHash = await bcrypt.hash(user.password, 12);
    await prisma.user.update({ where: { email: 'asha@example.com' }, data: { passwordHash: oldHash } });

    const res = await request(app).post('/api/auth/login').send({ ...user, password: 'wrong-pass-1' });
    expect(res.status).toBe(401);
    const saved = await prisma.user.findUnique({ where: { email: 'asha@example.com' } });
    expect(saved.passwordHash).toBe(oldHash);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await request(app).post('/api/auth/register').send(user);
    const wrongPw = await request(app).post('/api/auth/login').send({ ...user, password: 'wrong-pass-1' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'whatever1' });

    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });

  it('rejects requests without a token, with a bad token, or signed with the old fallback secret', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', 'token=not.a.jwt')).status).toBe(401);

    const forged = jwt.sign({ sub: 'someone', email: 'x@y.z' }, 'fallback_secret');
    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${forged}`);
    expect(res.status).toBe(401);
  });

  it('rate-limits login attempts (10 per minute per IP)', async () => {
    const attempt = () => request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
    await awayFromMinuteEdge(); // the 11 requests must land in one rate-limit window
    for (let i = 0; i < 10; i += 1) await attempt();
    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
