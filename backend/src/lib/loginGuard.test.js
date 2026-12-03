import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb } from '../../tests/helpers.js';

const { createLoginGuard } = createRequire(import.meta.url)('./loginGuard.js');

describe('loginGuard (unit)', () => {
  it('locks an email after 5 failures in the window, and the lock expires', () => {
    let t = 0;
    const guard = createLoginGuard({ now: () => t });
    for (let i = 0; i < 4; i += 1) guard.recordFailure('a@x.co');
    expect(guard.lockedFor('a@x.co')).toBe(0);
    guard.recordFailure('a@x.co');
    expect(guard.lockedFor('a@x.co')).toBeGreaterThan(0);
    expect(guard.lockedFor('b@x.co')).toBe(0); // other emails unaffected
    t += 15 * 60 * 1000 + 1;
    expect(guard.lockedFor('a@x.co')).toBe(0);
  });

  it('old failures fall out of the window; a success clears the count', () => {
    let t = 0;
    const guard = createLoginGuard({ now: () => t });
    for (let i = 0; i < 4; i += 1) guard.recordFailure('a@x.co');
    t += 16 * 60 * 1000; // the 4 failures are now outside the 15-minute window
    guard.recordFailure('a@x.co');
    expect(guard.lockedFor('a@x.co')).toBe(0);
    for (let i = 0; i < 3; i += 1) guard.recordFailure('a@x.co');
    guard.recordSuccess('a@x.co');
    guard.recordFailure('a@x.co');
    expect(guard.lockedFor('a@x.co')).toBe(0);
  });
});

describe('account lockout (API)', () => {
  let app;
  beforeEach(async () => {
    await resetDb();
    app = createApp();
    await request(app).post('/api/auth/register').send({ email: 'lock@example.com', password: 'right-password' });
  });
  afterAll(() => prisma.$disconnect());

  const login = (password, email = 'lock@example.com') => request(app).post('/api/auth/login').send({ email, password });

  it('after 5 wrong passwords even the right one is refused for a while', async () => {
    for (let i = 0; i < 5; i += 1) expect((await login('wrong-password')).status).toBe(401);
    const locked = await login('right-password');
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('locks unknown emails the same way, so the lock reveals nothing', async () => {
    for (let i = 0; i < 5; i += 1) await login('whatever-123', 'nobody@example.com');
    expect((await login('whatever-123', 'nobody@example.com')).body.error.code).toBe('ACCOUNT_LOCKED');
    expect((await login('right-password')).status).toBe(200); // a different email is unaffected
  });
});
