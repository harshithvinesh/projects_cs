// Fixed-window counters in Postgres (table "RateLimitHit"), shared by every API server.
// Used by the rate limiters (as an express-rate-limit store) and by the login lock.
const prisma = require('../config/prisma');
const { log, errorFields } = require('./logger');
const { captureError } = require('./sentry');
const { reportOnce } = require('./reportOnce');

const windowOf = (now, windowMs) => new Date(Math.floor(now / windowMs) * windowMs);

// Columns are TIMESTAMP (no zone) holding UTC, as Prisma writes them. Raw SQL converts the
// bound Date explicitly, so a database session in another time zone can't shift the windows.

// Adds one hit to `key` in the window containing `now`; returns the new count.
// `keepMs` is how long the row outlives its window's start (the login lock keeps two windows).
async function hitWindow({ key, windowMs, now = Date.now(), keepMs = windowMs }) {
  const windowStart = windowOf(now, windowMs);
  const expiresAt = new Date(windowStart.getTime() + keepMs);
  const rows = await prisma.$queryRaw`
    INSERT INTO "RateLimitHit" ("key", "windowStart", "hits", "expiresAt")
    VALUES (${key}, ${windowStart}::timestamptz AT TIME ZONE 'UTC', 1, ${expiresAt}::timestamptz AT TIME ZONE 'UTC')
    ON CONFLICT ("key", "windowStart") DO UPDATE SET "hits" = "RateLimitHit"."hits" + 1
    RETURNING "hits"`;
  return { hits: Number(rows[0].hits), windowStart, expiresAt };
}

// Hits for `key` in the window containing `now` (0 if none).
async function hitsIn({ key, windowMs, now = Date.now() }) {
  const row = await prisma.rateLimitHit.findUnique({
    where: { key_windowStart: { key, windowStart: windowOf(now, windowMs) } },
  });
  return row ? row.hits : 0;
}

// Logs at most once a minute and tells Sentry at most once per 5 minutes, per process.
function reportStoreError(err) {
  reportOnce('rate-store-log', 60_000, () => log.error('rate store failed', errorFields(err)));
  reportOnce('rate-store-sentry', 300_000, () => captureError(err));
}

function createPgStore({ prefix, now = Date.now }) {
  let windowMs = 60_000;
  const full = (key) => `${prefix}:${key}`;
  return {
    localKeys: false,
    init(options) {
      windowMs = options.windowMs;
    },
    async increment(key) {
      const { hits, windowStart } = await hitWindow({ key: full(key), windowMs, now: now() });
      return { totalHits: hits, resetTime: new Date(windowStart.getTime() + windowMs) };
    },
    async decrement(key) {
      await prisma.$executeRaw`
        UPDATE "RateLimitHit" SET "hits" = GREATEST("hits" - 1, 0)
        WHERE "key" = ${full(key)} AND "windowStart" = (${windowOf(now(), windowMs)}::timestamptz AT TIME ZONE 'UTC')`;
    },
    async resetKey(key) {
      await prisma.rateLimitHit.deleteMany({ where: { key: full(key) } });
    },
  };
}

// Wraps any store so its errors are reported (scrubbed, throttled) and then rethrown,
// letting express-rate-limit's passOnStoreError allow the request.
function withReporting(store) {
  const wrap =
    (fn) =>
    async (...args) => {
      try {
        return await fn(...args);
      } catch (err) {
        reportStoreError(err);
        throw err;
      }
    };
  return {
    ...store,
    init: store.init?.bind(store),
    increment: wrap(store.increment.bind(store)),
    decrement: wrap(store.decrement.bind(store)),
    resetKey: wrap(store.resetKey.bind(store)),
  };
}

async function deleteExpired(now = Date.now()) {
  const { count } = await prisma.rateLimitHit.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  return count;
}

// Every server clears expired rows every 10 minutes; unref'd so it never keeps the process alive.
function startCleanup(intervalMs = 10 * 60 * 1000) {
  const timer = setInterval(() => {
    deleteExpired().catch(reportStoreError);
  }, intervalMs);
  timer.unref();
  return timer;
}

module.exports = { createPgStore, withReporting, hitWindow, hitsIn, deleteExpired, startCleanup, reportStoreError };
