import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp } from './helpers.js';

const require = createRequire(import.meta.url);
const env = require('../src/config/env.js');

describe('app security basics', () => {
  const app = createApp();

  it('answers the health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.ok).toBe(true);
  });

  it('allows the configured frontend origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not allow other origins (CORS was "*" before)', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns the standard error shape for unknown routes and bad JSON', async () => {
    const missing = await request(app).get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const badJson = await request(app)
      .post('/api/auth/demo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('fails to start outside test when CLERK_SECRET_KEY is missing', () => {
    const base = {
      DATABASE_URL: 'postgresql://kym:pw@localhost:5432/db',
      JWT_SECRET: 'a-very-long-secret-that-is-32-chars-min',
      CLERK_PUBLISHABLE_KEY: 'pk_live_abc',
    };
    expect(() => env.parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(/CLERK_SECRET_KEY/);
    expect(() => env.parseEnv({ ...base, NODE_ENV: 'development' })).toThrow(/CLERK_SECRET_KEY/);
  });
});
