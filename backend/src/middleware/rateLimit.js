const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { getAuth } = require('@clerk/express');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { readCookie, COOKIE_NAME } = require('./auth');
const { isDemoEmail } = require('../lib/demo');
const { createPgStore, withReporting } = require('../lib/pgRateStore');

// The library's own logger would print the raw store error (which can hold values);
// withReporting already logs and reports it, scrubbed.
const quietLogger = { warn: (...args) => console.warn(...args), error: () => {} };

function limiter(windowMs, limit, keyGenerator, store) {
  return rateLimit({
    windowMs,
    limit,
    store: withReporting(store),
    passOnStoreError: true, // if Postgres is down the app is down anyway; never lock everyone out
    logger: quietLogger,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Logged in → count per user (one account can't spread load over many IPs, and people
// sharing an office Wi-Fi don't share a limit). Otherwise → per IP.
function userOrIp(req) {
  try {
    const auth = getAuth(req);
    if (auth?.userId) return `user:clerk:${auth.userId}`;
  } catch {
    // fallback if called outside clerkMiddleware
  }
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    try {
      const { sub, email } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
      if (sub && isDemoEmail(email)) return `user:${sub}`;
    } catch {
      // invalid or expired demo cookie: fall through to the IP
    }
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
}

// Counts live in Postgres, shared by every server using the same `prefix` ('rl' in
// production). Tests give each app its own prefix so counters never leak between tests.
// `makeStore` and `generalLimit` are test hooks.
function createLimiters({ prefix = 'rl', makeStore, generalLimit = 300 } = {}) {
  const store = (name) => (makeStore ? makeStore(name) : createPgStore({ prefix: `${prefix}:${name}` }));
  return {
    auth: limiter(60 * 1000, 10, undefined, store('auth')), // demo login & account delete: 10 per minute per IP
    general: limiter(15 * 60 * 1000, generalLimit, userOrIp, store('general')), // everything else: 300 per 15 min per user (or IP)
  };
}

module.exports = { createLimiters, userOrIp };
