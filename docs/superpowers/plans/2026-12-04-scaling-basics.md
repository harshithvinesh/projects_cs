# Scaling basics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the backend run as several copies with shared limits, log every request with an ID, report unexpected errors to Sentry without private data, and be ready for Neon's pooled connection.

**Architecture:** A small Postgres table (`RateLimitHit`) backs a custom `express-rate-limit` store and the login lock. A request-ID middleware and a tiny JSON logger write one line per request. `@sentry/node` starts only when `SENTRY_DSN` is set, and a `beforeSend` scrubber removes everything except the error type, stack, route, request ID and an anonymous user ID. Prisma gets a `directUrl` for migrations.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, express-rate-limit 8, `@sentry/node` (new, approved), Vitest + Supertest, React 19.

**Spec:** `docs/superpowers/specs/2026-12-04-scaling-basics-design.md`

## Global Constraints
- Only one new dependency: `@sentry/node`. No pino, no Redis.
- **Never** log or send to Sentry: error messages (any error), request bodies, query strings, cookies, headers, emails, amounts or names. Keep error name, `code`, stack and route path.
- Anonymous user ID = first 12 hex of HMAC-SHA256(`JWT_SECRET`, `"log:" + userId`). Email key = HMAC-SHA256(`JWT_SECRET`, `"email:" + email.toLowerCase()`), hex.
- Limits unchanged: auth 10 per minute per IP; general 300 per 15 min per user (or IP).
- Login lock: locked 15 min when failures in the current + previous 15-min window reach 5.
- Store errors fail **open**; reported to Sentry at most once per 5 min per process, logged at most once per minute.
- Sentry only when `SENTRY_DSN` is set; `sendDefaultPii: false`, no tracing, `maxBreadcrumbs: 0`, unhandled rejections `strict` (process exits; Render restarts).
- Logger is silent when `NODE_ENV=test`. `/api/health` is never logged.
- Never read or write `.env` or `.env.example` files or connection strings (AGENTS.md; owner sets them).
- Backend has no `lint` script; verification is `npm test` in `backend/`, `npm run lint` and `npm run build` in `frontend/`.

## Review Focus
1. Two app instances with the **same** prefix (the multi-server case) must share a count; with different prefixes (tests) they must not.
2. A thrown error whose message contains an amount (e.g. `"fee 255555 > tds"`) must not appear in the log line, the 500 body or the Sentry event.
3. Database outage: hundreds of failing store calls → requests still allowed, one Sentry report per 5 minutes, not hundreds.
4. A forged `X-Request-Id` (too long, spaces, `<script>`) is replaced, never echoed.
5. Login failures straddling a window edge (4 at the end of one window + 1 at the start of the next) lock the email.

---

### Task 1: Request IDs and request logs

**Files:**
- Create: `backend/src/middleware/requestId.js`, `backend/src/lib/logger.js`, `backend/src/lib/anonId.js`, `backend/tests/observability.test.js`
- Modify: `backend/src/app.js`, `backend/src/middleware/errorHandler.js`, `backend/src/server.js`, `frontend/src/components/ui/States.jsx`

**Interfaces:**
- Produces: `requestId()` middleware (sets `req.id`, header `X-Request-Id`); `log.info|warn|error(msg: string, fields?: object)`; `log.setSink(fn)` / `log.resetSink()` for tests (sink receives the parsed object); `anonUserId(userId: string): string` (12 hex); `hmacHex(label: string, value: string): string`; `errorFields(err): { errName, errCode?, stack }` (never the message).

- [ ] **Step 1: Write failing tests** in `tests/observability.test.js` (use `log.setSink` to capture lines even in test mode):
  - `sets X-Request-Id on every response` → `GET /api/health` has header matching `/^[0-9a-f-]{36}$/`.
  - `reuses a valid incoming id` → send `X-Request-Id: abcd1234-ok`, response header equals it.
  - `replaces an invalid incoming id` → send `'<script>' + 'x'.repeat(80)`; header ≠ sent value and matches UUID.
  - `logs one line per request without the query string` → `GET /api/transactions?search=Zomato` (logged in): captured line has `msg: 'request'`, `path: '/api/transactions'`, `status: 200`, numeric `ms`, `reqId`, `user` of length 12; `JSON.stringify(line)` doesn't contain `Zomato`.
  - `does not log the health check` → no line for `/api/health`.
  - `500 hides the message and returns requestId` → mount a test route on a fresh app that throws `new Error('fee 255555 > tds')`; body is `{ error: { code: 'INTERNAL', message: 'Something went wrong', requestId: <header value> } }`; captured error line has `errName: 'Error'`, a `stack`, and `JSON.stringify` doesn't contain `255555`.
  (For the throwing route: `createApp({ extraRoutes(app) { app.get('/api/boom', ...) } })` — add that optional hook to `createApp`, used only by tests.)
- [ ] **Step 2: Run** `npx vitest run tests/observability.test.js` → FAIL (no header, no logger module).
- [ ] **Step 3: Implement.** `requestId` first in `app.js` (before helmet). Request line written on `res.on('finish')` using `req.baseUrl + req.path`-style path without query (`req.originalUrl.split('?')[0]`), `user: req.user ? anonUserId(req.user.id) : undefined`. `errorHandler` 500 branch: `log.error('unhandled', { reqId: req.id, ...errorFields(err) })` and `requestId: req.id` in the body; other branches unchanged. `server.js` startup line via `log.info('listening', { port, env })`.
- [ ] **Step 4: Frontend.** `ErrorState` shows `Reference: <first 8 chars>` under the message when `error?.response?.data?.error?.requestId` exists (small muted text, class `state__ref`).
- [ ] **Step 5: Run** `npm test` (backend) → all pass; `npm run lint && npm run build` (frontend) → clean.
- [ ] **Step 6: Commit** `feat(api): request IDs and one log line per request`.

### Task 2: Sentry with scrubbing

**Files:**
- Create: `backend/src/lib/sentry.js`, `backend/src/lib/scrub.js`, `backend/src/lib/scrub.test.js`
- Modify: `backend/package.json` (add `@sentry/node`), `backend/src/config/env.js` (`SENTRY_DSN` optional, empty → undefined, like `GOOGLE_CLIENT_ID`), `backend/src/server.js`, `backend/src/middleware/errorHandler.js`

**Interfaces:**
- Consumes: `anonUserId`, `errorFields` (Task 1).
- Produces: `initSentry(): boolean` (true only if `env.SENTRY_DSN`); `captureError(err, { reqId?, userId? }): void` (no-op when not initialised); `scrubEvent(event): event` (pure).

- [ ] **Step 1: Write failing tests** in `scrub.test.js`:
  - `scrubEvent strips request data` → input event with `request: { method:'POST', url:'https://api.x/api/clients?search=Ravi', data:'{"feePaise":255555}', cookies:{kym:'t'}, headers:{cookie:'t'}, query_string:'search=Ravi' }`, `user: { id:'u1', email:'a@b.co', ip_address:'1.2.3.4' }`, `exception: { values: [{ type:'PrismaClientValidationError', value:'Argument feePaise: 255555' }] }`, `extra: { body:'x' }`, `contexts: { runtime:{name:'node'}, foo:{bar:1} }` → output: `request` equals `{ method:'POST', url:'https://api.x/api/clients' }`; `user` has only `id`; exception `value` equals `'PrismaClientValidationError'`; no `extra`; `contexts` has `runtime` only; `JSON.stringify(out)` contains none of `255555`, `Ravi`, `a@b.co`, `1.2.3.4`.
  - `scrubEvent keeps an error code` → event with `tags: { errCode: 'P2025' }` and exception `{ type: 'PrismaClientKnownRequestError', value: 'No record for Ravi' }` → exception `value` equals `'PrismaClientKnownRequestError P2025'`.
  - `captureError is a no-op without SENTRY_DSN` → `initSentry()` returns `false`; `captureError(new Error('x'))` doesn't throw.
- [ ] **Step 2: Run** `npx vitest run src/lib/scrub.test.js` → FAIL.
- [ ] **Step 3: Install** `npm install @sentry/node` (in `backend/`).
- [ ] **Step 4: Implement.** `Sentry.init({ dsn, environment: env.NODE_ENV, release: process.env.RENDER_GIT_COMMIT, sendDefaultPii: false, maxBreadcrumbs: 0, beforeSend: scrubEvent, integrations: [Sentry.onUnhandledRejectionIntegration({ mode: 'strict' })] })` — no `tracesSampleRate`. `captureError` uses `Sentry.withScope`: `setTag('requestId', reqId)`, `setTag('errCode', err.code)` if present, `setUser({ id: anonUserId(userId) })` if present. `server.js` calls `initSentry()` before `createApp()`. `errorHandler` 500 branch calls `captureError(err, { reqId: req.id, userId: req.user?.id })`.
- [ ] **Step 5: Run** `npm test` → all pass.
- [ ] **Step 6: Commit** `feat(api): report unexpected errors to Sentry, scrubbed`.

### Task 3: Shared rate-limit store in Postgres

**Files:**
- Create: `backend/prisma/migrations/20261204150000_rate_limit/migration.sql`, `backend/src/lib/pgRateStore.js`, `backend/src/lib/pgRateStore.test.js`, `backend/src/lib/reportOnce.js`
- Modify: `backend/prisma/schema.prisma`, `backend/src/middleware/rateLimit.js`, `backend/src/app.js`, `backend/src/server.js`

**Interfaces:**
- Consumes: `log`, `captureError` (Tasks 1–2).
- Produces:
  - Model `RateLimitHit { key String; windowStart DateTime; hits Int; expiresAt DateTime; @@id([key, windowStart]); @@index([expiresAt]) }` (no relation to User).
  - `createPgStore({ prefix: string, now?: () => number })` → express-rate-limit Store with `init(options)` (reads `windowMs`), `increment(key) → { totalHits, resetTime }`, `decrement(key)`, `resetKey(key)`, `localKeys = false`.
  - `hitWindow({ key, windowMs, now }) → Promise<{ hits: number, windowStart: Date, expiresAt: Date }>` (shared with Task 4).
  - `deleteExpired(now?) → Promise<number>`; `startCleanup(intervalMs = 600000)` returns the timer (`unref`'d).
  - `reportOnce(name: string, everyMs: number, fn: () => void)` — runs `fn` at most once per `everyMs` per process for that `name`.
  - `createLimiters({ prefix })` — production prefix `'rl'`; in `NODE_ENV=test`, `createApp()` passes `'rl-' + crypto.randomUUID()`.

- [ ] **Step 1: Write failing tests** in `pgRateStore.test.js` (real test DB; clean `RateLimitHit` in `beforeEach`):
  - `counts hits in one window` → three `increment('k')` with fixed `now` → totalHits 1,2,3; `resetTime` = windowStart + windowMs.
  - `starts again in the next window` → advance `now` by `windowMs` → totalHits 1.
  - `two stores with the same prefix share a count` → stores A and B with prefix `'p'`: A.increment, B.increment → B returns 2.
  - `different prefixes don't share` → prefix `'p1'` and `'p2'` → each 1.
  - `decrement and resetKey` → after 2 hits, decrement → next increment 2; resetKey → next increment 1.
  - `deleteExpired removes only expired rows`.
  - `fails open when the store errors` (API level): `createApp()` whose store's `increment` rejects (inject via `createLimiters({ store })` test hook) → 20 requests to `/api/categories` (logged in) all return 200; `captureError` spy called once (use `reportOnce` with injected clock or spy on the module).
  - `general limit still applies` → with a fresh prefix and `limit` lowered via test hook `createLimiters({ prefix, generalLimit: 3 })`, 4th request → 429 `RATE_LIMITED`.
- [ ] **Step 2: Run** `npx vitest run src/lib/pgRateStore.test.js` → FAIL.
- [ ] **Step 3: Migration** `20261204150000_rate_limit`: create table `"RateLimitHit"` (`key TEXT`, `"windowStart" TIMESTAMP(3)`, `hits INTEGER NOT NULL`, `"expiresAt" TIMESTAMP(3) NOT NULL`, primary key (`key`, `"windowStart"`), index on `"expiresAt"`). Add the model to `schema.prisma`; `npx prisma generate`.
- [ ] **Step 4: Implement.** `hitWindow`: `windowStart = floor(now / windowMs) * windowMs`; one `$queryRaw` `INSERT … VALUES (…, 1, …) ON CONFLICT (key, "windowStart") DO UPDATE SET hits = "RateLimitHit".hits + 1 RETURNING hits`. Limiter options add `store`, `passOnStoreError: true`. On store error: `reportOnce('rate-store-sentry', 300000, () => captureError(err))` and `reportOnce('rate-store-log', 60000, () => log.error('rate store failed', errorFields(err)))`. `server.js` calls `startCleanup()`.
- [ ] **Step 5: Run** `npm test` → all pass (existing auth rate-limit tests included).
- [ ] **Step 6: Commit** `feat(api): share rate limits across servers through Postgres`.

### Task 4: Login lock in Postgres

**Files:**
- Modify: `backend/src/lib/loginGuard.js`, `backend/src/lib/loginGuard.test.js`, `backend/src/modules/auth/auth.service.js`, `backend/src/app.js`

**Interfaces:**
- Consumes: `hitWindow`, `hmacHex` (Tasks 1, 3), the `RateLimitHit` table.
- Produces: `createLoginGuard({ prefix, maxFailures = 5, windowMs = 900000, lockMs = 900000, now })` with **async** `lockedFor(email) → Promise<ms>`, `recordFailure(email) → Promise<void>`, `recordSuccess(email) → Promise<void>`. Keys: `${prefix}:login-fail:${hmacHex('email', email)}`, `${prefix}:login-lock:${…}`.

- [ ] **Step 1: Update tests** (unit tests become async, each with a fresh prefix):
  - existing `locks an email after 5 failures…` (await each call).
  - `old failures fall out after two windows` → 4 failures, advance 31 min, 1 failure → not locked.
  - `failures straddling a window edge lock` → `now` = 14:59 into a window: 4 failures; advance 2 min (next window): 1 failure → locked.
  - `a success clears the count` (as today).
  - `stores no plain email` → after a failure, no `RateLimitHit.key` contains `a@x.co`.
  - `fails open` → guard whose DB call rejects → `lockedFor` resolves 0, `recordFailure` doesn't throw.
  - existing API lockout tests unchanged.
- [ ] **Step 2: Run** `npx vitest run src/lib/loginGuard.test.js` → FAIL (sync guard, no straddle lock).
- [ ] **Step 3: Implement.** Failure: `hitWindow` on the fail key; also read the previous window's row; if current + previous ≥ `maxFailures`, upsert the lock key row with `expiresAt = now + lockMs` and delete both fail rows. `lockedFor`: lock row's `expiresAt − now` if positive, else 0. `recordSuccess`: delete fail rows for that email. Errors: caught, reported like Task 3 (`reportOnce`), fail open. `auth.service.js` awaits `lockedFor`, `recordFailure`, `recordSuccess`. `app.js` passes the same prefix as the limiters.
- [ ] **Step 4: Run** `npm test` → all pass.
- [ ] **Step 5: Commit** `feat(auth): share the login lock across servers`.

### Task 5: Pooled connection, env vars and docs

**Files:**
- Modify: `backend/prisma/schema.prisma` (datasource `directUrl = env("DIRECT_URL")`), `backend/tests/setup.js`, `backend/tests/globalSetup.js`, `docker-compose.yml`, `deploy/projects_cs-root/.github/workflows/expense-tracker-ci.yml`, `deploy/projects_cs-root/render.yaml`, `docs/ARCHITECTURE.md` (§10 env vars; observability and rate-limit notes), `docs/DEPLOY.md`, `docs/DATABASE.md` (RateLimitHit), `SECURITY.md` (what is and isn't sent to Sentry), `backend/src/lib/loginGuard.js` header comment (no longer in-memory).

- [ ] **Step 1: Check docs.** Look up current Neon + Prisma guidance (context7 or official docs) for the pooled URL parameters (`pgbouncer=true`, `connection_limit`) and `directUrl`; note the result in the ledger.
- [ ] **Step 2: Wire `DIRECT_URL`.** Test setup and globalSetup set `DIRECT_URL` to the test URL; docker-compose sets it equal to its `DATABASE_URL`; CI sets it equal to `TEST_DATABASE_URL`; `render.yaml` lists `DIRECT_URL` and `SENTRY_DSN` with `sync: false`.
- [ ] **Step 3: Run** `npm test` → all pass (migrations run through `directUrl`). Run `docker compose config -q` → exit 0.
- [ ] **Step 4: Docs.** DEPLOY.md gets an ordered owner checklist: (1) add `DIRECT_URL` = Neon direct address; (2) switch `DATABASE_URL` to the pooled address with the verified parameters; (3) create a Sentry project, add `SENTRY_DSN`; (4) deploy; (5) check `/api/health` and one log line in Render. Plus: "deploying before step 1 fails the start command". ARCHITECTURE §10 lists `DIRECT_URL`, `SENTRY_DSN`. Tell the owner the two `.env.example` lines to add themselves.
- [ ] **Step 5: Final verification.** Backend `npm test`; frontend `npm run lint` and `npm run build`; all green.
- [ ] **Step 6: Commit** `chore(db): directUrl for migrations; docs for pooled DB and Sentry`.
