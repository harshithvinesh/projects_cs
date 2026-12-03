// "Sign in with Google": tokens here are signed by a key pair made in the test, and Google's
// key download (fetch) is replaced, so nothing ever talks to Google.
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { authFrom, createApp, prisma, resetDb } from '../../../tests/helpers.js';

const env = createRequire(import.meta.url)('../../config/env.js');
const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
const KID = 'test-key-1';
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const { privateKey: strangerKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

function googleToken(claims = {}, { key = privateKey, audience = CLIENT_ID, expiresIn = '5m' } = {}) {
  return jwt.sign(
    { sub: 'google-sub-123', email: 'Asha.Consultant@gmail.com', email_verified: true, name: 'Asha K.', ...claims },
    key,
    { algorithm: 'RS256', keyid: KID, audience, issuer: 'https://accounts.google.com', expiresIn },
  );
}

describe('POST /api/auth/google', () => {
  let app;

  beforeAll(() => {
    const jwk = { ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }));
  });
  beforeEach(async () => {
    await resetDb();
    app = createApp(); // fresh rate-limit counters for every test
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.$disconnect();
  });

  const signIn = (credential) => request(app).post('/api/auth/google').send({ credential });

  it('creates an account on first sign-in, logs in with the cookie, and sets up categories', async () => {
    const res = await signIn(googleToken());
    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(true);
    expect(res.body.data.user).toMatchObject({ email: 'asha.consultant@gmail.com', name: 'Asha K.', hasPassword: false, googleLinked: true });
    expect(JSON.stringify(res.body)).not.toMatch(/eyJ/); // no token in the body

    const me = await request(app).get('/api/auth/me').set(authFrom(res));
    expect(me.status).toBe(200);
    const cats = await request(app).get('/api/categories').set(authFrom(res));
    expect(cats.body.data.length).toBeGreaterThan(5);
  });

  it('signs the same Google account into the same user next time', async () => {
    const first = await signIn(googleToken());
    const again = await signIn(googleToken({ email: 'new-address@gmail.com' })); // same sub, email changed at Google
    expect(again.body.data.created).toBe(false);
    expect(again.body.data.user.id).toBe(first.body.data.user.id);
  });

  it('links to an existing password account with the same verified email', async () => {
    await request(app).post('/api/auth/register').send({ email: 'asha.consultant@gmail.com', password: 'password-123' });
    const res = await signIn(googleToken());
    expect(res.body.data).toMatchObject({ created: false, user: { hasPassword: true, googleLinked: true } });
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects tokens for another app, unverified emails, forged signatures and expired tokens', async () => {
    expect((await signIn(googleToken({}, { audience: 'someone-elses-app' }))).status).toBe(401);
    expect((await signIn(googleToken({ email_verified: false }))).status).toBe(401);
    expect((await signIn(googleToken({}, { key: strangerKey }))).status).toBe(401);
    expect((await signIn(googleToken({}, { expiresIn: -10 }))).status).toBe(401);
    expect((await signIn('not-a-token-at-all-but-long-enough')).status).toBe(401);
    expect((await request(app).post('/api/auth/google').send({})).status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });

  it('a Google-only account cannot log in with a password until it sets one', async () => {
    await signIn(googleToken());
    const res = await request(app).post('/api/auth/login').send({ email: 'asha.consultant@gmail.com', password: 'anything-123' });
    expect(res.status).toBe(401);
  });

  it('answers 503 when Google sign-in is not configured', async () => {
    const saved = env.GOOGLE_CLIENT_ID;
    env.GOOGLE_CLIENT_ID = undefined;
    try {
      const res = await signIn(googleToken());
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
    } finally {
      env.GOOGLE_CLIENT_ID = saved;
    }
  });
});
