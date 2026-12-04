import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../tests/helpers.js';

const require = createRequire(import.meta.url);
const { createPgStore, deleteExpired } = require('./pgRateStore.js');
const { reportOnce } = require('./reportOnce.js');
const { log } = require('./logger.js');

const WINDOW = 60_000;
const T0 = Date.UTC(2026, 11, 4, 10, 0, 0); // start of a window

function store(prefix, clock) {
  const s = createPgStore({ prefix, now: () => clock.t });
  s.init({ windowMs: WINDOW });
  return s;
}

describe('Postgres rate-limit store', () => {
  let clock;
  beforeEach(async () => {
    await prisma.$executeRawUnsafe('DELETE FROM "RateLimitHit"');
    clock = { t: T0 + 1000 };
  });
  afterAll(() => prisma.$disconnect());

  it('counts hits in one window', async () => {
    const s = store('p', clock);
    expect((await s.increment('k')).totalHits).toBe(1);
    expect((await s.increment('k')).totalHits).toBe(2);
    const third = await s.increment('k');
    expect(third.totalHits).toBe(3);
    expect(third.resetTime.getTime()).toBe(T0 + WINDOW);
  });

  it('starts again in the next window', async () => {
    const s = store('p', clock);
    await s.increment('k');
    await s.increment('k');
    clock.t += WINDOW;
    expect((await s.increment('k')).totalHits).toBe(1);
  });

  it('two stores with the same prefix share a count', async () => {
    const a = store('p', clock);
    const b = store('p', clock);
    await a.increment('k');
    expect((await b.increment('k')).totalHits).toBe(2);
  });

  it("different prefixes don't share", async () => {
    await store('p1', clock).increment('k');
    expect((await store('p2', clock).increment('k')).totalHits).toBe(1);
  });

  it('decrement and resetKey', async () => {
    const s = store('p', clock);
    await s.increment('k');
    await s.increment('k');
    await s.decrement('k');
    expect((await s.increment('k')).totalHits).toBe(2);
    await s.resetKey('k');
    expect((await s.increment('k')).totalHits).toBe(1);
  });

  it('deleteExpired removes only expired rows', async () => {
    const s = store('p', clock);
    await s.increment('old');
    clock.t += WINDOW;
    await s.increment('new');
    expect(await deleteExpired(clock.t)).toBe(1);
    const keys = (await prisma.$queryRawUnsafe('SELECT key FROM "RateLimitHit"')).map((r) => r.key);
    expect(keys).toEqual(['p:new']);
  });
});

describe('Postgres rate-limit store on a non-UTC database session', () => {
  const { hitWindow, hitsIn } = require('./pgRateStore.js');
  beforeAll(async () => {
    await prisma.$executeRawUnsafe(`ALTER DATABASE expense_tracker_test SET timezone TO 'Asia/Kolkata'`);
    await prisma.$disconnect(); // new connections pick up the time zone
  });
  afterAll(async () => {
    await prisma.$executeRawUnsafe('ALTER DATABASE expense_tracker_test RESET timezone');
    await prisma.$disconnect();
  });

  it('a raw write and a Prisma read agree on the window', async () => {
    await prisma.$executeRawUnsafe('DELETE FROM "RateLimitHit"');
    const [row] = await prisma.$queryRawUnsafe('SHOW timezone');
    const tz = Object.values(row)[0];
    expect(tz).toBe('Asia/Kolkata');
    const now = T0 + 1000;
    await hitWindow({ key: 'tz', windowMs: WINDOW, now });
    await hitWindow({ key: 'tz', windowMs: WINDOW, now });
    expect(await hitsIn({ key: 'tz', windowMs: WINDOW, now })).toBe(2);
  });
});

describe('limiters on the shared store (API)', () => {
  let lines;
  beforeEach(async () => {
    await resetDb();
    reportOnce.reset();
    lines = [];
    log.setSink((l) => lines.push(l));
  });
  afterEach(() => log.resetSink());

  it('fails open when the store errors, and reports it once', async () => {
    const broken = () => ({
      init() {},
      increment: async () => {
        throw new Error('connection refused 255555');
      },
      decrement: async () => {},
      resetKey: async () => {},
    });
    const healthy = createApp();
    const { auth } = await signup(request, healthy, 'open@example.com');
    const app = createApp({ limits: { makeStore: broken } });
    for (let i = 0; i < 20; i += 1) {
      const res = await request(app).get('/api/categories').set(auth);
      expect(res.status).toBe(200);
    }
    expect(lines.filter((l) => l.msg === 'rate store failed')).toHaveLength(1);
    expect(JSON.stringify(lines)).not.toContain('255555');
  });

  it('general limit still applies', async () => {
    const app = createApp({ limits: { generalLimit: 3 } });
    const { auth } = await signup(request, createApp(), 'limit@example.com');
    for (let i = 0; i < 3; i += 1) expect((await request(app).get('/api/categories').set(auth)).status).toBe(200);
    const res = await request(app).get('/api/categories').set(auth);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('reportOnce', () => {
  it('runs at most once per interval per name', () => {
    reportOnce.reset();
    let t = 0;
    let calls = 0;
    const fn = () => {
      calls += 1;
    };
    const now = () => t;
    reportOnce('x', 1000, fn, now);
    reportOnce('x', 1000, fn, now);
    t = 999;
    reportOnce('x', 1000, fn, now);
    expect(calls).toBe(1);
    t = 1000;
    reportOnce('x', 1000, fn, now);
    expect(calls).toBe(2);
  });
});
