// Per-account protection against password guessing, on top of the per-IP rate limit:
// after MAX_FAILURES wrong passwords for one email within WINDOW_MS, that email is locked
// for LOCK_MS. Keyed by the email typed (whether or not the account exists), so the lock
// never reveals which emails are registered.
//
// In memory: fine for one API instance (Render free/starter). With several instances, move
// this to the database or Redis so the count is shared.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_TRACKED = 10_000; // memory cap: oldest entries are dropped first

function createLoginGuard({ maxFailures = MAX_FAILURES, windowMs = WINDOW_MS, lockMs = LOCK_MS, now = () => Date.now() } = {}) {
  const entries = new Map(); // email → { failures: number[], lockedUntil: number }

  function prune(entry, t) {
    entry.failures = entry.failures.filter((at) => t - at < windowMs);
  }

  return {
    // Milliseconds left on the lock, or 0 if the email may try.
    lockedFor(email) {
      const entry = entries.get(email);
      if (!entry) return 0;
      const left = entry.lockedUntil - now();
      return left > 0 ? left : 0;
    },
    recordFailure(email) {
      const t = now();
      const entry = entries.get(email) || { failures: [], lockedUntil: 0 };
      prune(entry, t);
      entry.failures.push(t);
      if (entry.failures.length >= maxFailures) {
        entry.lockedUntil = t + lockMs;
        entry.failures = [];
      }
      entries.delete(email); // re-insert so Map order = least recently used first
      entries.set(email, entry);
      if (entries.size > MAX_TRACKED) entries.delete(entries.keys().next().value);
    },
    recordSuccess(email) {
      entries.delete(email);
    },
  };
}

module.exports = { createLoginGuard, MAX_FAILURES, LOCK_MS };
