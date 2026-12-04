import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb } from '../../tests/helpers.js';

const { createLoginGuard } = createRequire(import.meta.url)('./loginGuard.js');
const { deleteExpired } = createRequire(import.meta.url)('./pgRateStore.js');

const MIN = 60 * 1000;
const T0 = Date.UTC(2026, 11, 4, 10, 0, 0); // start of a 15-minute window

describe('loginGuard (unit)', () => {
  let clock;
  let n = 0;
  const guardAt = (opts = {}) => {
    n += 1;
    return createLoginGuard({ prefix: `lg-test-${n}`, now: () => clock.t, ...opts });
  };
  beforeEach(async () => {
    // Fixed clock times repeat on every run, so leftover rows would leak between runs.
    await prisma.$executeRawUnsafe('DELETE FROM "RateLimitHit"');
    clock = { t: T0 + MIN };
  });

  it('locks an email after 5 failures in the window, and the lock expires', async () => {
    const guard = guardAt();
    for (let i = 0; i < 4; i += 1) await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBe(0);
    await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBeGreaterThan(0);
    expect(await guard.lockedFor('b@x.co')).toBe(0); // other emails unaffected
    clock.t += 15 * MIN + 1;
    expect(await guard.lockedFor('a@x.co')).toBe(0);
  });

  it('old failures fall out after two windows', async () => {
    const guard = guardAt();
    for (let i = 0; i < 4; i += 1) await guard.recordFailure('a@x.co');
    clock.t += 31 * MIN;
    await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBe(0);
  });

  it('failures straddling a window edge lock', async () => {
    const guard = guardAt();
    clock.t = T0 + 14 * MIN + 59 * 1000; // 1 s before the window ends
    for (let i = 0; i < 4; i += 1) await guard.recordFailure('a@x.co');
    clock.t += 2 * MIN; // next window
    await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBeGreaterThan(0);
  });

  it('straddling failures still lock after expired rows are cleaned up', async () => {
    const guard = guardAt();
    clock.t = T0 + 14 * MIN + 59 * 1000;
    for (let i = 0; i < 4; i += 1) await guard.recordFailure('a@x.co');
    clock.t += 2 * MIN;
    await deleteExpired(clock.t); // the cleanup timer runs between the two windows
    await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBeGreaterThan(0);
  });

  it('a success clears the count', async () => {
    const guard = guardAt();
    for (let i = 0; i < 4; i += 1) await guard.recordFailure('a@x.co');
    await guard.recordSuccess('a@x.co');
    await guard.recordFailure('a@x.co');
    expect(await guard.lockedFor('a@x.co')).toBe(0);
  });

  it('stores no plain email', async () => {
    const guard = guardAt();
    await guard.recordFailure('a@x.co');
    const mine = `lg-test-${n}:`;
    const keys = (await prisma.$queryRawUnsafe('SELECT key FROM "RateLimitHit"'))
      .map((r) => r.key)
      .filter((k) => k.startsWith(mine));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.some((k) => k.includes('a@x.co'))).toBe(false);
  });

  it('fails open when the database errors', async () => {
    const down = async () => {
      throw new Error('connection refused');
    };
    const guard = guardAt({ ops: { hitWindow: down, hitsIn: down, findLock: down, setLock: down, clear: down } });
    expect(await guard.lockedFor('a@x.co')).toBe(0);
    await expect(guard.recordFailure('a@x.co')).resolves.toBeUndefined();
    await expect(guard.recordSuccess('a@x.co')).resolves.toBeUndefined();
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
