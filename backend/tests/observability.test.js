import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers.js';

const require = createRequire(import.meta.url);
const { log } = require('../src/lib/logger.js');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('request IDs and request logs', () => {
  let lines;
  beforeEach(async () => {
    await resetDb();
    lines = [];
    log.setSink((line) => lines.push(line));
  });
  afterEach(() => log.resetSink());
  afterAll(() => prisma.$disconnect());

  it('sets X-Request-Id on every response', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('reuses a valid incoming id', async () => {
    const res = await request(createApp()).get('/api/health').set('X-Request-Id', 'abcd1234-ok');
    expect(res.headers['x-request-id']).toBe('abcd1234-ok');
  });

  it('replaces an invalid incoming id', async () => {
    const bad = `<script>${'x'.repeat(80)}`;
    const res = await request(createApp()).get('/api/health').set('X-Request-Id', bad);
    expect(res.headers['x-request-id']).not.toBe(bad);
    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('logs one line per request without the query string', async () => {
    const app = createApp();
    const { auth } = await signup(request, app, 'log@example.com');
    lines.length = 0;
    const res = await request(app).get('/api/transactions?search=Zomato').set(auth);
    expect(res.status).toBe(200);
    const reqLines = lines.filter((l) => l.msg === 'request');
    expect(reqLines).toHaveLength(1);
    const [line] = reqLines;
    expect(line).toMatchObject({ path: '/api/transactions', method: 'GET', status: 200, reqId: res.headers['x-request-id'] });
    expect(typeof line.ms).toBe('number');
    expect(line.user).toMatch(/^[0-9a-f]{12}$/);
    expect(JSON.stringify(line)).not.toContain('Zomato');
  });

  it('does not log the health check', async () => {
    await request(createApp()).get('/api/health');
    expect(lines.filter((l) => l.msg === 'request')).toHaveLength(0);
  });

  it('a multi-line error message never reaches the log', async () => {
    const app = createApp({
      extraRoutes(a) {
        a.get('/api/boom', () => {
          throw new Error('Invalid invocation:\n  data: {\n    feePaise: 255555,\n    note: "Ravi"\n  }');
        });
      },
    });
    await request(app).get('/api/boom');
    const err = lines.find((l) => l.level === 'error');
    expect(err.stack).toMatch(/^\s+at /);
    expect(JSON.stringify(lines)).not.toContain('255555');
    expect(JSON.stringify(lines)).not.toContain('Ravi');
  });

  it('database outage errors reach Sentry once, not once per request', async () => {
    const sentry = require('../src/lib/sentry.js');
    const { reportOnce } = require('../src/lib/reportOnce.js');
    reportOnce.reset();
    const spy = vi.spyOn(sentry, 'captureError').mockImplementation(() => {});
    const app = createApp({
      limits: { makeStore: () => ({ init() {}, increment: async () => ({ totalHits: 1, resetTime: undefined }), decrement() {}, resetKey() {} }) },
      extraRoutes(a) {
        a.get('/api/down', () => {
          const err = new Error("Can't reach database server");
          err.name = 'PrismaClientInitializationError';
          err.errorCode = 'P1001';
          throw err;
        });
        a.get('/api/other', () => {
          throw new Error('real bug');
        });
      },
    });
    for (let i = 0; i < 10; i += 1) expect((await request(app).get('/api/down')).status).toBe(500);
    expect(spy).toHaveBeenCalledTimes(1);
    await request(app).get('/api/other');
    await request(app).get('/api/other');
    expect(spy).toHaveBeenCalledTimes(3); // ordinary bugs are still all reported
    spy.mockRestore();
  });

  it('500 hides the message and returns requestId', async () => {
    const app = createApp({
      extraRoutes(a) {
        a.get('/api/boom', () => {
          throw new Error('fee 255555 > tds');
        });
      },
    });
    const res = await request(app).get('/api/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong', requestId: res.headers['x-request-id'] },
    });
    const err = lines.find((l) => l.level === 'error');
    expect(err).toMatchObject({ errName: 'Error', reqId: res.headers['x-request-id'] });
    expect(typeof err.stack).toBe('string');
    expect(JSON.stringify(lines)).not.toContain('255555');
  });

  it('never writes Authorization headers or __session cookies to request or error logs', async () => {
    const app = createApp({
      extraRoutes(a) {
        a.get('/api/fail-with-auth', () => {
          throw new Error('unexpected failure');
        });
      },
    });
    const secretJwt = 'header.payload.secret-clerk-jwt-value';
    const secretSession = 'secret-clerk-session-cookie-value';
    await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${secretJwt}`)
      .set('Cookie', `__session=${secretSession}`);
    await request(app)
      .get('/api/fail-with-auth')
      .set('Authorization', `Bearer ${secretJwt}`)
      .set('Cookie', `__session=${secretSession}`);

    const serialized = JSON.stringify(lines);
    expect(serialized).not.toContain(secretJwt);
    expect(serialized).not.toContain(secretSession);
    expect(serialized).not.toContain('__session');
    expect(serialized).not.toContain('Authorization');
  });
});
