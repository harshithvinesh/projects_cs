# ARCHITECTURE: Personal Finance Dashboard

## As built
- **Frontend:** React 19 + Vite 8, React Router 7, TanStack Query 5, axios (`frontend/src/api/client.js`), and `@clerk/react` (`ClerkProvider`, `<SignIn />`, `<SignUp />`, `<UserProfile />`). Browser calls go to same-origin `/api` (Vite proxy in dev, Vercel rewrite in production), with short-lived Clerk session JWTs sent as `Authorization: Bearer` headers (never stored in `localStorage`).
- **Backend:** Express 5 + Prisma 6.19 (PostgreSQL 16). Entry: `backend/src/server.js`; testable app builder: `backend/src/app.js`. Modular layout under `backend/src/modules/<name>/` (`routes → controller → service`, zod `validate`, central `errorHandler`, JSON request logger, Sentry scrubbing).
- **DB:** PostgreSQL 16 (`postgres:16-alpine` locally, Neon in production), schema managed by Prisma Migrate.
- **Auth:** Clerk (`@clerk/express` `clerkMiddleware()` + `getAuth(req)`) for real users, linking/creating our `User` row by `clerkUserId` and verified email. The shared demo account uses a separate demo-only `httpOnly` `token` cookie (`POST /api/auth/demo`).
- **Security & CI:** `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, and `JWT_SECRET` are required on startup (`env.js`). Helmet headers, strict CORS allow-list, PostgreSQL-backed rate limits (`RateLimitHit`), strict CSP in `frontend/vercel.json`, Vitest + Supertest against real PostgreSQL, GitHub Actions CI + `npm audit` + CodeQL.

## 1. Stack and why

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 + Vite, **React Router**, **TanStack Query**, **Recharts**, Lucide | Already React. Query handles caching, loading and error states. Recharts covers line charts and sparklines |
| Backend | **Express 5** (modular monolith) | Already in place, simple, one deploy |
| ORM / DB | **Prisma 6 + PostgreSQL 16** (Neon or Supabase in production) | Money data is relational: foreign keys, unique and CHECK constraints, SQL reporting by IST month and FY. JSONB covers flexible import payloads |
| Validation | **zod** | One schema per route, reusable on the frontend |
| Security | helmet, express-rate-limit, cors allow-list, bcrypt | Standard, small |
| Uploads | multer (memory storage, 5 MB limit) | Files are parsed and then discarded, never stored on disk |
| AI | **Anthropic SDK**, structured JSON output | Text → transaction, receipt image → items, categorizing unclear lines |
| Statement parsing | `xlsx` (CSV/XLS); PDF later | SBI net banking exports XLS/CSV |
| Tests | **Vitest + Supertest** (API), Playwright (one end-to-end smoke test) | Fast, same language |
| Hosting | **Vercel** (frontend) · **Render** (API) · **Neon / Supabase** (PostgreSQL) | Free or cheap tiers, push-to-deploy from GitHub |

## 2. Target folder structure

```
backend/
  src/
    server.js            # starts the HTTP server
    app.js               # builds the Express app (testable without a port)
    config/env.js        # reads env vars and checks them with zod; crashes if missing
    config/prisma.js
    middleware/          # auth, validate(zod), rateLimit, upload, errorHandler
    lib/                 # money (paise), dates (IST), fingerprint, AppError
    modules/
      auth/              # routes, controller, service, schema, *.test.js
      transactions/
      clients/           # clients + consultations
      categories/
      dashboard/         # summary queries for the dashboard
      ingest/            # sms, statement, receipt, text → ImportItem
      ai/                # Claude client + prompts + JSON schemas
  prisma/schema.prisma, seed.js
frontend/
  src/
    app/                 # App, routes, providers (QueryClient, Auth)
    api/                 # axios client + one file per module
    features/            # dashboard, transactions, clients, inbox, settings, auth
    components/ui/       # GlassCard, StatTile, DataTable, ...
    styles/tokens.css
    lib/                 # money, dates, format
```
Each backend module follows **routes → controller (HTTP only) → service (logic + Prisma)**. The current `routes/` and `controllers/` move into `modules/` one by one.

## 3. Components

```mermaid
flowchart LR
  P[Android phone<br/>SMS forwarder] -->|HTTPS + ingest token| API
  B[Browser<br/>React on Vercel] -->|/api via Vercel rewrite| API[Express API<br/>Render]
  API --> M[(PostgreSQL)]
  API -->|parse / categorize| AI[Claude API]
  subgraph API_mods[API modules]
    A1[auth] --- A2[transactions] --- A3[clients]
    A4[dashboard] --- A5[ingest] --- A6[ai]
  end
  API --- API_mods
```

## 4. Key flow: SBI SMS → transaction

```mermaid
sequenceDiagram
  participant Ph as Android forwarder
  participant API as /api/ingest/sms
  participant P as SMS parser
  participant AI as Claude
  participant DB as PostgreSQL
  participant U as User (Inbox)
  Ph->>API: POST {text, sender, receivedAt} + X-Ingest-Token
  API->>API: check token, sender is SBI, rate limit
  API->>P: regex parse (amount, debit/credit, ref no, merchant)
  alt parsed with confidence
    P-->>API: fields
  else unknown format
    API->>AI: extract fields (JSON schema)
    AI-->>API: fields + confidence
  end
  API->>DB: fingerprint exists?
  alt duplicate
    API-->>Ph: 200 {status: duplicate}
  else new
    API->>DB: save ImportItem (pending review)
    API-->>Ph: 202 {status: queued}
    U->>API: confirm / edit
    API->>DB: create Transaction, mark item confirmed
  end
```

**Why parse with rules first and AI second:** SBI's SMS formats are stable, so regex is free, instant and predictable. AI only handles messages the rules don't recognize, which keeps cost near zero.

## 5. Import and AI pipeline (all sources)

```mermaid
flowchart LR
  S1[SMS] --> N[Normalize]
  S2[Statement rows] --> N
  S3[Receipt image] --> AIx[Claude vision]
  S4[Typed sentence] --> AIt[Claude text]
  AIx --> N
  AIt --> N
  N --> F[Fingerprint + dedupe]
  F --> C[Categorize<br/>rules → past choices → AI]
  C --> IB[ImportItem: pending]
  IB -->|user confirms| TX[(Transaction / PurchaseItem)]
```

- **Normalize:** amount → paise (integer), date → UTC (shown in IST), direction (debit/credit), merchant cleaned up, account shortened to its last 4 digits.
- **Fingerprint:** `sha256(userId | date (day) | amountPaise | direction | refNo or merchant)`. It's unique per user, so re-importing the same SMS or statement is safe.
- **Categorize:** (1) your own rules ("SWIGGY → Food") → (2) the category you chose last time for this merchant → (3) AI with your category list. The confidence is saved, and low confidence means the item waits for your review.
- **AI rules:** structured JSON output that is checked against a zod schema. Bank SMS text containing OTPs or balances is masked before sending. No account numbers are sent. Each user has a daily AI call limit.

## 6. Auth
- **Real users (Clerk):** `@clerk/react` handles sign-in, sign-up, password reset, email verification, and Google OAuth, issuing short-lived session JWTs in memory (never stored in `localStorage`) and a same-origin `__session` cookie. Every API request sends `Authorization: Bearer <jwt>` through the same-origin `/api` proxy (Vite in dev, Vercel rewrite in production).
- **Backend verification:** `@clerk/express` `clerkMiddleware({ authorizedParties })` verifies session JWTs on `/api/*`. `protect` (`src/middleware/auth.js`) reads `getAuth(req).userId` and resolves our internal `User` row by `clerkUserId`. On first sign-in, `resolveClerkUser` fetches the Clerk user via `clerkClient.users.getUser`, requires a **verified** primary email (`403 EMAIL_NOT_VERIFIED` otherwise), and links to an existing `User` with that email or creates a new `User` with default categories. `GET /api/auth/me` keeps `User.email` synced with the verified Clerk primary email (keeping the old email on conflict).
- **Demo account:** The shared read-only demo account (`demo@example.com`) keeps its own `httpOnly`, `Secure` (prod), `SameSite=Lax` cookie (`POST /api/auth/demo`), isolated from Clerk rate limits and bot checks. Any non-demo `token` cookie is rejected. At startup, before it listens, the API makes the account's data again if it is more than a day old (`refreshDemo` in `backend/prisma/seed.js`): its dates count back from the day it was made, and visitors can add things to it.
- `protect` middleware → `req.user.id` (our PostgreSQL `User.id`). **Every service query includes `userId`.**
- **Ingest token (for SMS):** a random 32-byte token per user, shown once in Settings, with **only its hash stored**. Sent in the `X-Ingest-Token` header and only valid for `/api/ingest/sms`. Can be revoked or reissued.

## 7. API style
REST + JSON under `/api`. Success: `{ data, meta? }`. Error: `{ error: { code, message, details? } }`. Lists use cursor pagination (`?cursor=&limit=`). Money is always in **paise**, as integers. Dates are ISO 8601. Full list in API.md.

## 8. Errors and logging
- Services throw an `AppError(code, status, message)`. Express 5 passes async errors through automatically, and one `errorHandler` turns them into the standard error shape. Unknown errors become a 500 with a generic message.
- Every request gets an id (`X-Request-Id`, `src/middleware/requestId.js`) and one JSON log line (`src/lib/logger.js`): reqId, method, path **without the query string**, status, ms, and an anonymous user id (keyed hash, `src/lib/anonId.js`). Error lines carry the error's type, code and stack, **never its message**. A 500 response includes `requestId`, shown in the UI as *Reference*.
- Unexpected errors and crashes go to Sentry when `SENTRY_DSN` is set (`src/lib/sentry.js`), scrubbed by `src/lib/scrub.js` (no bodies, cookies, headers, query strings, emails, IPs or messages). A crash exits the process after reporting; Render restarts it.
- Rate limits and the login lock count in Postgres (`RateLimitHit`, `src/lib/pgRateStore.js`), so every API copy shares them and restarts keep them. If the database errors they fail open and report once per 5 minutes.
- **Never log** request bodies, tokens, SMS text, emails or amounts.

## 9. Security checklist
Full policy, accepted risks and the incident plan: `SECURITY.md`. Operations: `docs/DEPLOY.md`.
- [x] `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, and `JWT_SECRET` are required on startup (no fallback); docker-compose reads them from `.env`
- [x] CORS allow-list = `FRONTEND_URL` (also passed as Clerk `authorizedParties`)
- [x] helmet (API) + strict CSP, HSTS, frame-ancestors, nosniff, Referrer/Permissions-Policy (website, `frontend/vercel.json`); secure demo cookie in production; no source maps
- [x] zod validation on every body, query and param
- [x] Rate limits: demo login & account delete 10/min per IP; general 300/15 min per user (Clerk or demo) or IP; shared across API copies through Postgres (`RateLimitHit`)
- [ ] Rate limits still to add: AI 30/day per user, SMS ingest 120/hour per token
- [x] Every query filtered by user, plus an automated test that user B can't read user A's data
- [ ] Uploads: type and size checks, memory only, discarded after parsing
- [x] Data export (CSV, formula-safe) and account deletion (password or email confirmation, cascade)
- [x] CI: tests, `npm audit`, CodeQL; Dependabot weekly

## 10. Environment variables (names only)
Backend: `NODE_ENV`, `PORT`, `DATABASE_URL` (the app's connection; Neon's pooled address in production), `DIRECT_URL` (direct connection for `prisma migrate`; same as `DATABASE_URL` locally), `SENTRY_DSN` (optional; turns on error tracking), `JWT_SECRET` (HMAC key for log/Sentry anonymization and demo cookie), `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_JWT_KEY` (optional; enables networkless JWT verification), `FRONTEND_URL`, `TRUST_PROXY` (proxies in front of the API; 1 locally/Render only, 2 in production behind the Vercel rewrite), `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT`, `COOKIE_DOMAIN` (optional).
Frontend: `VITE_CLERK_PUBLISHABLE_KEY` (required; Clerk publishable key), `VITE_PROXY_TARGET` (dev only: where Vite forwards `/api`, default `http://localhost:4000`; production uses the Vercel `/api` rewrite).
Seed: `DEMO_PASSWORD` (optional; legacy seed password for the made-up demo account created by `npm run seed`).

## 11. Testing
- **Unit:** money/date helpers, SMS parser (one test per SBI message format, using **fake** sample texts), fingerprinting, categorization rules.
- **API:** Supertest against `app.js` with a test database: auth, user isolation, transaction CRUD, ingest skipping duplicates.
- **E2E:** one Playwright smoke test: register → quick-add → appears on the dashboard.
- **CI:** GitHub Actions on every push/PR touching `expense-tracker/`: backend lint and tests on a real PostgreSQL, frontend lint + build, `npm audit`, CodeQL (`deploy/projects_cs-root/.github/workflows/`).

## 12. Deploy

```mermaid
flowchart LR
  G[GitHub main] -->|auto deploy| V[Vercel: frontend]
  G -->|auto deploy| R[Render: API]
  V -->|/api/* rewrite| R
  R --> A[(Neon / Supabase Postgres)]
  R --> C[Claude API]
```
- **Render (Singapore):** Blueprint `render.yaml`. Build `npm ci --include=dev && npx prisma generate`; start `npx prisma migrate deploy && node src/server.js`; health check `/api/health`; deploys only after CI passes. The free tier sleeps after inactivity (first request takes about 30–50 s). ASSUMPTION: acceptable for MVP.
- Step-by-step setup, checks after the first deploy, monitoring and maintenance: `docs/DEPLOY.md`.
- **Database:** a free Neon or Supabase PostgreSQL project; `DATABASE_URL` with `sslmode=require`; backups as the plan allows.
- **Vercel:** root `expense-tracker/frontend`; `vercel.json` forwards `/api/*` to Render, serves the SPA, and sets the security headers (`npm run preview` applies the same headers locally).
- **Installable app (F24):** `public/manifest.webmanifest` and `public/icons/` are static files; Vercel serves files that exist before the SPA rewrite, and the CSP's `default-src 'self'` covers the manifest. No service worker (Chrome no longer needs one to install), so every deploy reaches the installed app on its next open and nothing is cached on the phone.

## How it works, explained simply
1. You open the website. Vercel sends your browser the React app.
2. You log in through Clerk (email/password or Google). Clerk gives your browser a short-lived session token, which the API verifies on every request and maps to your `User` record. Or, if you click **Try live demo**, the API gives your browser a read-only demo cookie.
3. When SBI texts you about a payment, the forwarding app on your phone sends that message to the API with your secret import token.
4. The API reads the amount and shop name. If it can't understand the message, it asks Claude to.
5. The API checks it hasn't already seen that payment, guesses the category, and puts it in your **Import inbox**.
6. You tap **Confirm**, and it becomes a real transaction in the database.
7. The dashboard asks the API for totals (earned, spent, clients) and draws the charts.
8. Nobody else can see your data, because every database query is filtered to your user id.
