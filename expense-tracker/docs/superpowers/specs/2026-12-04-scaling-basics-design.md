# Scaling basics: shared limits, request logs, error tracking, pooled database (design)

Status: waiting for approval · Date: 2026-12-04

## Why
More users should not break the site. Today the backend only works correctly as **one** server that never restarts:
- Rate limits (`src/middleware/rateLimit.js`) and the login lock (`src/lib/loginGuard.js`) count in memory. Every deploy or restart resets them, and with two servers each keeps its own count, so every limit is effectively multiplied.
- There are no request logs and no error alerts; a failed request leaves only a `console.error` line.
- Prisma connects straight to Neon. Every server copy opens its own connection pool, and Neon caps connections, so more copies or a spike can exhaust them.

Success: the backend can run as 2+ copies behind Render's load balancer with limits that still hold, the owner is emailed when a 500 happens without any private data leaving the server, and any error a user sees carries an ID that finds the matching log line.

## Decided with the owner
- **Error tracking: Sentry, with private data stripped.** Only error type, stack, route, request ID and an anonymous user ID leave the server.
- **Shared counts in Postgres** (a small table), not Redis.
- **Our own small logger** (one JSON line per request), not pino.
- One new dependency: `@sentry/node`. No others.

## Goals / non-goals / anti-goals
- Goals: limits and the login lock shared across copies and surviving restarts; request ID on every response; one structured log line per request; Sentry for unexpected (500) errors; Prisma ready for Neon's pooled address.
- Non-goals: Redis, caching, read replicas, frontend Sentry, performance tracing, load testing, background job queue (comes with imports, F8).
- **Anti-goals (a failure even if it works):** any amount, merchant, note, client name, email, cookie, token or request body reaching Sentry or the logs; a database hiccup locking every user out; tests becoming flaky because they share counters.

## Approaches
**Shared counts**
1. *Postgres table (chosen):* one upsert per counted request; no new service. Cost: one small write per API request.
2. Redis (e.g. Upstash): faster, but another account, connection string and failure point. Rejected for this size.
3. Keep memory, switch later: deploys keep resetting limits; easy to forget before scaling out. Rejected.

**Logs:** own ~40-line logger (chosen) vs pino + pino-http (two dependencies for features not needed yet).

**Error tracking:** Sentry scrubbed (chosen) vs own logs only (no alert when something breaks).

## Design

### 1. Shared counter store
New model (one migration):
```
RateLimitHit
  key        String     // e.g. "general:user:<id>", "auth:ip:<ip>", "login-fail:<hash>"
  windowStart DateTime  // start of the fixed window
  hits       Int
  expiresAt  DateTime   // windowStart + window length
  @@id([key, windowStart])
  @@index([expiresAt])
```
- **Rate limits:** a custom `express-rate-limit` store (`src/lib/pgRateStore.js`) implementing its Store interface (`init`, `increment`, `decrement`, `resetKey`) with fixed windows, same limits as today (auth 10/min per IP, general 300/15 min per user or IP). `increment` is a single `INSERT … ON CONFLICT (key, "windowStart") DO UPDATE SET hits = hits + 1 RETURNING hits`.
- **Login lock:** `loginGuard` stores in the same table: failures under `login-fail:<emailHash>` in 15-minute fixed windows, the lock under `login-lock:<emailHash>` (15 min). *Builder's call:* to keep today's "5 in any 15 minutes" strength at window edges, the email locks when **current + previous window** reach 5 failures. That is slightly stricter than today (a failure counts for up to 30 min); the test "old failures fall out of the window" moves to 30 minutes. Its methods become async; `auth.service.js` awaits them. Emails are never stored: the key uses an HMAC-SHA256 of the lower-cased email.
- **If the database errors**, limits fail **open** (`passOnStoreError: true`) and the guard treats the email as not locked. The error is logged and sent to Sentry **at most once per 5 minutes per server** (*builder's call*, so an outage can't flood Sentry or use up its free plan); further store errors are logged at most once a minute. Reason: if Postgres is down the app is down anyway; failing closed would lock everyone out when it comes back.
- **Cleanup:** each server deletes expired rows (`expiresAt < now()`) every 10 minutes on an `unref`'d timer, started from `server.js` only (not in tests).
- **Tests stay isolated:** each `createApp()` gets its own key prefix in the test environment (production uses a fixed prefix so copies share counts). Existing rate-limit and login-guard tests keep passing.

### 2. Request IDs and logs
- `src/middleware/requestId.js`: use the incoming `X-Request-Id` only if it matches `^[A-Za-z0-9-]{8,64}$`, else `crypto.randomUUID()`. Set `req.id` and the `X-Request-Id` response header.
- `src/lib/logger.js`: `log.info/warn/error(msg, fields)` writes one JSON line to stdout (`{ time, level, msg, ...fields }`). Silent when `NODE_ENV=test`.
- One line per request on `finish`: `reqId, method, path, status, ms, user`. **`path` excludes the query string** (search terms can be merchant names). `user` is the anonymous user ID.
- **Anonymous user ID:** first 12 hex chars of HMAC-SHA256(`JWT_SECRET`, `"log:" + userId`). Same function used for Sentry.
- `/api/health` is not logged (Render pings it constantly).
- 500 responses gain `requestId`: `{ error: { code: 'INTERNAL', message, requestId } }`. The frontend `ErrorState` shows it as "Reference: <first 8 chars>" when present. Other errors (400, 404, 429) are unchanged.
- `errorHandler` replaces `console.error` with `log.error` (error name, `code` if any, stack, reqId). **Error messages are never logged or sent, for any error** (*builder's call*, from the anti-goals: a message can contain an amount, a name or a field value). Stack frames (file, line, function) are kept, which is enough to find the bug.
- `server.js` startup line moves to the logger.

### 3. Sentry
- `@sentry/node`, initialised in `src/lib/sentry.js` **only when `SENTRY_DSN` is set**. Local, Docker and tests never send anything.
- Settings: `sendDefaultPii: false`, no tracing (`tracesSampleRate` unset), `maxBreadcrumbs: 0`, `environment` = `NODE_ENV`, `release` = `RENDER_GIT_COMMIT` when present.
- Captured: only unexpected errors (the 500 branch of `errorHandler`), plus crashes through Sentry's built-in uncaught-exception and unhandled-rejection handlers, set so the process **exits after reporting** (unhandled rejections in `strict` mode) and Render restarts it (*builder's call*: a process in an unknown state shouldn't keep serving money data). No hand-written process handlers in `server.js`, so nothing is reported twice. Without `SENTRY_DSN`, Node's default crash behaviour is unchanged. AppErrors, validation errors and 4xx are never sent.
- `beforeSend` scrubber (`src/lib/scrub.js`, unit-tested on its own), applied to every event:
  - delete `request.data`, `request.cookies`, `request.headers`, `request.query_string`; keep `request.method` and the URL **without** its query string;
  - `user` = `{ id: <anonymous user ID> }` only;
  - tags: `requestId`;
  - every exception's message is replaced with its name (plus `code` if present);
  - drop `extra` and `contexts` except `runtime`/`os`.
- The owner creates the Sentry project and sets `SENTRY_DSN` on Render. Alert e-mails are Sentry's default.

### 4. Pooled database connection
- `schema.prisma` datasource gains `directUrl = env("DIRECT_URL")`. `DATABASE_URL` (used by the app) becomes Neon's **pooled** address; `DIRECT_URL` (used by `prisma migrate deploy`) is the direct address.
- `docker-compose.yml`, the test setup and the CI workflow (`deploy/projects_cs-root/`) set `DIRECT_URL` to the same value as `DATABASE_URL`; `render.yaml` lists `DIRECT_URL` and `SENTRY_DSN` as variables the owner fills in (`sync: false`).
- `docs/DEPLOY.md` gets the Render steps, **in this order**: add `DIRECT_URL` (direct address) first, then switch `DATABASE_URL` to the pooled one with `connection_limit` set, then deploy. Deploying before `DIRECT_URL` exists fails the start command (`migrate deploy`). The exact query parameters (`pgbouncer=true`, `connection_limit`) are checked against current Neon and Prisma docs by the builder.
- Claude never reads or writes the connection strings; the owner sets them.

### Env vars (added to `docs/ARCHITECTURE.md` §10; `.env.example` lines are left for the owner)
`DIRECT_URL` (required where migrations run), `SENTRY_DSN` (optional).

## Tests
- `pgRateStore`: increments within a window, resets in a new window, two app instances with the same prefix share a count (the multi-server case), store error → request allowed.
- `loginGuard`: existing behaviour on the DB store (lock after 5, unlock after 15 min with an injected clock), email not stored in plain text.
- Request ID: header set; valid incoming ID reused; invalid one replaced; 500 body includes `requestId`.
- Logger: request line has no query string; health check not logged.
- Scrubber: a sample event with body, cookies, headers, query, email and an exception message containing an amount comes out with none of them.
- Store error during an outage: many failing requests produce one Sentry report per 5 minutes.
- Login lock: 4 failures at the end of one window + 1 at the start of the next locks the email.
- Sentry not initialised without `SENTRY_DSN`.
- Whole suite, lint and frontend build stay green.

## Left to the builder
Exact log field names beyond those listed; the cleanup query details; where the scrubber's Prisma check lives; wording of the "Reference" line (follow DESIGN.md); the Neon URL parameters (verified against docs).
