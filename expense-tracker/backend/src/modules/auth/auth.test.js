import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { awayFromMinuteEdge, createApp, prisma, resetDb, testClerk } from '../../../tests/helpers.js';

const require = createRequire(import.meta.url);
const env = require('../../config/env.js');
const { DEFAULT_CATEGORIES } = require('../../lib/defaultCategories.js');

describe('Clerk auth and user linking', () => {
  let app;

  beforeEach(async () => {
    await resetDb();
    app = createApp();
  });
  afterAll(() => prisma.$disconnect());

  it('first Clerk sign-in creates a User with default categories and works via Bearer or __session cookie', async () => {
    testClerk.users.seed('user_new_1', { email: 'Asha@Example.com', verified: true, name: 'Asha K.' });
    const token = testClerk.signToken('user_new_1');

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user).toMatchObject({
      email: 'asha@example.com',
      name: 'Asha K.',
      isDemo: false,
    });

    const saved = await prisma.user.findUnique({ where: { clerkUserId: 'user_new_1' } });
    expect(saved).not.toBeNull();
    expect(saved.email).toBe('asha@example.com');
    expect(await prisma.category.count({ where: { userId: saved.id } })).toBe(DEFAULT_CATEGORIES.length);

    // Also works when sent via Clerk's same-origin __session cookie (with __client_uat and dev browser token).
    const viaCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`__session=${token}`, '__client_uat=1', '__clerk_db_jwt=dev']);
    expect(viaCookie.status).toBe(200);
    expect(viaCookie.body.data.user.id).toBe(saved.id);
  });

  it('first sign-in links an existing user (including Google-only accounts) by verified email and keeps all data', async () => {
    const existing = await prisma.user.create({
      data: {
        email: 'asha.consultant@gmail.com',
        username: 'asha',
        passwordHash: null,
        googleId: 'google-sub-1',
        categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })) },
      },
    });
    await prisma.client.create({ data: { userId: existing.id, name: 'Acme Ltd' } });

    testClerk.users.seed('user_clerk_link', { email: 'Asha.Consultant@gmail.com', verified: true, name: 'Asha K.' });
    const token = testClerk.signToken('user_clerk_link');

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.id).toBe(existing.id);
    expect(me.body.data.user.name).toBe('Asha K.');

    const updated = await prisma.user.findUnique({ where: { id: existing.id } });
    expect(updated.clerkUserId).toBe('user_clerk_link');
    expect(await prisma.client.count({ where: { userId: existing.id } })).toBe(1);
  });

  it('never links or creates an account when the Clerk email is unverified', async () => {
    await prisma.user.create({
      data: { email: 'victim@example.com', username: 'victim' },
    });

    testClerk.users.seed('user_unverified', { email: 'victim@example.com', verified: false });
    const token = testClerk.signToken('user_unverified');

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const saved = await prisma.user.findUnique({ where: { email: 'victim@example.com' } });
    expect(saved.clerkUserId).toBeNull();
  });

  it('rejects linking if the email is already bound to a different Clerk user', async () => {
    await prisma.user.create({
      data: { email: 'taken@example.com', username: 'taken', clerkUserId: 'user_original' },
    });

    testClerk.users.seed('user_other', { email: 'taken@example.com', verified: true });
    const token = testClerk.signToken('user_other');

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('GET /api/auth/me syncs verified primary email changes from Clerk, keeping the old one on conflict', async () => {
    testClerk.users.seed('user_sync_1', { email: 'old@example.com', verified: true });
    const token = testClerk.signToken('user_sync_1');
    const first = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.body.data.user.email).toBe('old@example.com');

    // User updates their verified primary email in Clerk.
    testClerk.users.seed('user_sync_1', { email: 'NewEmail@Example.com', verified: true });
    const synced = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(synced.status).toBe(200);
    expect(synced.body.data.user.email).toBe('newemail@example.com');

    // If another user already holds the target email, keep the existing email.
    await prisma.user.create({ data: { email: 'other@example.com', username: 'other' } });
    testClerk.users.seed('user_sync_1', { email: 'other@example.com', verified: true });
    const conflict = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(conflict.status).toBe(200);
    expect(conflict.body.data.user.email).toBe('newemail@example.com');
  });

  it('rejects requests without a session, or with expired, forged, wrong-party, or non-demo token cookies', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Cookie', ['__session=not.a.jwt', '__client_uat=1', '__clerk_db_jwt=dev'])
      ).status,
    ).toBe(401);

    testClerk.users.seed('user_exp', { email: 'exp@example.com', verified: true });
    const expired = testClerk.signToken('user_exp', { expiresIn: '-1s' });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`)).status).toBe(401);

    const { privateKey: untrustedKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const badSig = testClerk.signToken('user_exp', { secretKeyOverride: untrustedKey });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${badSig}`)).status).toBe(401);

    const wrongAzp = testClerk.signToken('user_exp', { azp: 'https://evil.example' });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${wrongAzp}`)).status).toBe(401);

    // Even a validly signed HS256 token cookie for a non-demo email is rejected.
    const regular = await prisma.user.create({ data: { email: 'regular@example.com', username: 'reg' } });
    const nonDemoCookie = jwt.sign({ sub: regular.id, email: regular.email }, env.JWT_SECRET, { algorithm: 'HS256' });
    expect((await request(app).get('/api/auth/me').set('Cookie', `token=${nonDemoCookie}`)).status).toBe(401);
  });

  it('logout clears the demo cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('token='));
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('rate-limits demo login attempts (10 per minute per IP)', async () => {
    const attempt = () => request(app).post('/api/auth/demo').send({});
    await awayFromMinuteEdge(); // the 11 requests must land in one rate-limit window
    for (let i = 0; i < 10; i += 1) await attempt();
    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
