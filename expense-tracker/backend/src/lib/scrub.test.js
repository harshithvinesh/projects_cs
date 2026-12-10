import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { scrubEvent } = require('./scrub.js');
const { initSentry, captureError } = require('./sentry.js');

describe('Sentry scrubbing', () => {
  it('scrubEvent strips request data, Authorization headers and __session cookies', () => {
    const out = scrubEvent({
      request: {
        method: 'POST',
        url: 'https://api.x/api/clients?search=Ravi',
        data: '{"feePaise":255555}',
        cookies: { __session: 'secret-clerk-session-cookie', token: 'secret-demo-cookie' },
        headers: {
          authorization: 'Bearer secret-clerk-bearer-jwt',
          Authorization: 'Bearer secret-clerk-bearer-jwt',
          cookie: '__session=secret-clerk-session-cookie; token=secret-demo-cookie',
        },
        query_string: 'search=Ravi',
      },
      user: { id: 'u1', email: 'a@b.co', ip_address: '1.2.3.4' },
      exception: { values: [{ type: 'PrismaClientValidationError', value: 'Argument feePaise: 255555' }] },
      extra: { body: 'x', __session: 'secret-clerk-session-cookie' },
      contexts: { runtime: { name: 'node' }, foo: { bar: 1 } },
    });
    expect(out.request).toEqual({ method: 'POST', url: 'https://api.x/api/clients' });
    expect(Object.keys(out.user)).toEqual(['id']);
    expect(out.exception.values[0].value).toBe('PrismaClientValidationError');
    expect(out.extra).toBeUndefined();
    expect(Object.keys(out.contexts)).toEqual(['runtime']);
    const text = JSON.stringify(out);
    for (const secret of [
      '255555',
      'Ravi',
      'a@b.co',
      '1.2.3.4',
      'secret-clerk-bearer-jwt',
      'secret-clerk-session-cookie',
      'secret-demo-cookie',
      '__session',
      'Authorization',
    ]) {
      expect(text).not.toContain(secret);
    }
  });

  it('scrubEvent keeps an error code', () => {
    const out = scrubEvent({
      tags: { errCode: 'P2025' },
      exception: { values: [{ type: 'PrismaClientKnownRequestError', value: 'No record for Ravi' }] },
    });
    expect(out.exception.values[0].value).toBe('PrismaClientKnownRequestError P2025');
  });

  it('captureError is a no-op without SENTRY_DSN', () => {
    expect(initSentry()).toBe(false);
    expect(() => captureError(new Error('x'), { reqId: 'r1', userId: 'u1' })).not.toThrow();
  });
});
