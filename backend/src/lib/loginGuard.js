// Per-account protection against password guessing, on top of the per-IP rate limit:
// after MAX_FAILURES wrong passwords for one email (counted over the current and previous
// 15-minute windows, so guesses straddling a window edge still count), that email is locked
// for LOCK_MS. Keyed by a keyed hash of the email typed (whether or not the account exists),
// so the lock never reveals which emails are registered and no email is stored.
//
// Stored in Postgres ("RateLimitHit"), so every API server shares it and restarts keep it.
// If the database errors, the guard fails open (the per-IP limit still applies).
const prisma = require('../config/prisma');
const { hmacHex } = require('./anonId');
const { hitWindow, hitsIn, reportStoreError } = require('./pgRateStore');

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const LOCK_EPOCH = new Date(0); // the lock row uses one fixed windowStart

const defaultOps = {
  hitWindow,
  hitsIn,
  async findLock(key) {
    return prisma.rateLimitHit.findUnique({ where: { key_windowStart: { key, windowStart: LOCK_EPOCH } } });
  },
  async setLock(key, expiresAt) {
    await prisma.rateLimitHit.upsert({
      where: { key_windowStart: { key, windowStart: LOCK_EPOCH } },
      create: { key, windowStart: LOCK_EPOCH, hits: 1, expiresAt },
      update: { expiresAt },
    });
  },
  async clear(key) {
    await prisma.rateLimitHit.deleteMany({ where: { key } });
  },
};

function createLoginGuard({
  prefix = 'rl',
  maxFailures = MAX_FAILURES,
  windowMs = WINDOW_MS,
  lockMs = LOCK_MS,
  now = () => Date.now(),
  ops = defaultOps, // test hook
} = {}) {
  const id = (email) => hmacHex('email', String(email).toLowerCase());
  const failKey = (email) => `${prefix}:login-fail:${id(email)}`;
  const lockKey = (email) => `${prefix}:login-lock:${id(email)}`;

  // Runs a database step; on error reports it (throttled) and returns `fallback`.
  async function safely(fn, fallback) {
    try {
      return await fn();
    } catch (err) {
      reportStoreError(err);
      return fallback;
    }
  }

  return {
    // Milliseconds left on the lock, or 0 if the email may try.
    lockedFor(email) {
      return safely(async () => {
        const lock = await ops.findLock(lockKey(email));
        const left = lock ? lock.expiresAt.getTime() - now() : 0;
        return left > 0 ? left : 0;
      }, 0);
    },
    recordFailure(email) {
      return safely(async () => {
        const t = now();
        const key = failKey(email);
        // Kept for two windows: the next window's check still reads this one.
        const { hits } = await ops.hitWindow({ key, windowMs, now: t, keepMs: 2 * windowMs });
        const previous = await ops.hitsIn({ key, windowMs, now: t - windowMs });
        if (hits + previous >= maxFailures) {
          await ops.setLock(lockKey(email), new Date(t + lockMs));
          await ops.clear(key);
        }
      }, undefined);
    },
    recordSuccess(email) {
      return safely(() => ops.clear(failKey(email)).then(() => undefined), undefined);
    },
  };
}

module.exports = { createLoginGuard, MAX_FAILURES, LOCK_MS };
