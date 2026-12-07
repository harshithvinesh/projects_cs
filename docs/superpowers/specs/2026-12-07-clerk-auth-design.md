# Replace App Login with Clerk (Design)

Status: approved · Date: 2026-12-07 · Target branch: `feat/clerk-auth`

## 1. Goal & Scope
Replace the app's custom email/password registration, login, password management, and Google Identity Services verification with **Clerk**, giving the app password reset, email verification, two-step login / MFA, and passkeys without maintaining custom auth flows.

Everything outside authentication — our `User` table as owner of all domain models (`userId` isolation, 404 on another user's records), demo account restrictions, step-2 mood onboarding & one-time mood prompt, SMS `ingestTokenHash`, rate limits, Sentry/log scrubbing, CSV export, and account deletion — stays intact.

---

## 2. Check Against Today's Code & Docs (Discrepancies Found)
1. **Demo account scope:** Beyond profile, password, and account deletion, `isDemoEmail` (`backend/src/lib/demo.js`) also enforces `403 DEMO_READ_ONLY` on `PATCH /api/auth/preferences` (`auth.service.js`), `PUT/DELETE /api/dashboard/layout` (`dashboard.service.js`), and `PUT/DELETE /api/budgets/:month` (`budgets.service.js`), while the frontend stores demo mood/layout/budget changes in `sessionStorage` (`useMood.js`, `useLayout.js`, `useBudget.js`). `loginGuard` also skips locking the demo email.
2. **`JWT_SECRET` dual use:** `backend/src/lib/anonId.js` uses `env.JWT_SECRET` as the HMAC key for `anonUserId` (request logs in `requestId.js` and Sentry user IDs in `sentry.js`) and `loginGuard.js` (`hmacHex`). Removing `JWT_SECRET` entirely without a replacement would break log/Sentry anonymization.
3. **CSV export uses `<a download>`:** `frontend/src/features/settings/SettingsPage.jsx` downloads CSVs via `<a href="/api/account/export/:dataset" download>`, relying solely on the browser sending the `httpOnly` cookie automatically.
4. **Strict CSP in `frontend/vercel.json`:** Production CSP currently allows only `'self'` and `https://accounts.google.com/gsi/*`. Clerk scripts, iframes, Turnstile bot protection, telemetry, and avatars will be blocked unless updated.
5. **Stale `## As built` sections in docs:** `docs/ARCHITECTURE.md` (lines 3–10) and `docs/API.md` (lines 5–16) still have outdated `## As built` sections describing `localStorage` Bearer tokens and unvalidated Express controllers; `docs/API.md` also lists `POST /auth/ingest-token` which is not yet routed in `auth.routes.js`.

---

## 3. Clerk Plan & Pricing Check
| Feature | Clerk Free (Hobby) | Clerk Pro |
|---|---|---|
| Price | **\$0 / month** | **\$25 / month** (\$20/mo billed annually) |
| Included users | Up to **50,000 Monthly Retained Users (MRU)** per app | Up to 50,000 MRU (then \$0.02+/MRU) |
| Email + password, password reset, email verification, Google OAuth | Included | Included |
| Email OTP / passwordless / Client Trust | Included | Included |
| **MFA (TOTP / SMS / backup codes)** & **Passkeys** in production | **Not included** (testable in dev mode only) | **Included** |
| Remove "Secured by Clerk" branding | Not included | Included |

**Impact:** The Free plan easily covers our user scale (1 owner + a few users later) for email/password, password reset, email verification, and Google OAuth. However, **two-step login (TOTP/SMS MFA) and passkeys in production require Clerk Pro (\$25/mo, or \$20/mo annual)**. See `DECISION NEEDED #1` below.

---

## 4. Architecture: How Requests Authenticate (Dev & Production)

### 4.1 Token Transport (Same-Origin Proxy + Bearer Header)
- **Clerk React SDK (`@clerk/react`)** manages the user session in the browser. (Note: `@clerk/clerk-react` is deprecated in favor of `@clerk/react`.)
- On every API request from `frontend/src/api/client.js`, an axios request interceptor fetches the short-lived Clerk session JWT via `getToken()` (no token is ever stored in `localStorage`) and sets `Authorization: Bearer <jwt>`.
- Because both local dev (`vite.config.js` `/api` → `http://localhost:4000`) and production (`frontend/vercel.json` `/api/:path*` → `https://kym-api-pppn.onrender.com/api/:path*`) run same-origin, Clerk JS also sets its short-lived `__session` cookie on the app origin (`SameSite=Lax`), which `@clerk/express`'s `clerkMiddleware()` reads automatically alongside the `Authorization: Bearer` header.
- **CSV Export fix:** Change `ExportCard` in `SettingsPage.jsx` from `<a href=... download>` to an authenticated axios request (`responseType: 'blob'`) triggering a client-side `URL.createObjectURL` download. That guarantees `Authorization: Bearer` is sent consistently for Clerk users and works identically for the demo cookie.

### 4.2 Backend Middleware Chain (`backend/src/app.js`, `middleware/auth.js`, `middleware/rateLimit.js`)
1. **`clerkMiddleware({ authorizedParties })`** runs globally before `/api` routes (skipped or bypassed safely if `CLERK_SECRET_KEY` is absent in isolated unit tests, or configured with test keys/mocked verifier). `authorizedParties` is populated from `env.corsOrigins` (`FRONTEND_URL`, e.g. `http://localhost:5173` in dev, `https://know-your-money-iota.vercel.app` in prod) to prevent cross-subdomain token reuse.
2. **`limiters.general` (`userOrIp` in `rateLimit.js`):** Calls `getAuth(req)`. If `auth.userId` is present (a verified Clerk user ID), keys by `user:clerk:<auth.userId>`; otherwise if a valid demo cookie is present, keys by `user:<subId>`; otherwise falls back to `ip:<ip>`.
   - Note: `express-rate-limit` runs before `protect` on `/api`. Keying by `clerkUserId` avoids an extra DB query on every rate-limited request while still giving each Clerk user their own 300 req / 15 min bucket.
   - `TRUST_PROXY` stays `1` locally and `2` in production (Vercel rewrite + Render LB).
3. **`protect` (`backend/src/middleware/auth.js`):**
   - Calls `const auth = getAuth(req)` (from `@clerk/express`).
   - **If `auth?.userId` is present:** Resolves our internal `User` row via `resolveClerkUser(auth.userId)` (finds by `clerkUserId`, or links/creates on first sign-in — see §5), and sets `req.user = { id: user.id, userId: user.id, email: user.email, clerkUserId: auth.userId }`.
   - **If no Clerk session** and the demo login option is enabled (Option A in §6): checks the `httpOnly` `token` cookie verified with `env.JWT_SECRET` **only if** the decoded subject maps to `isDemoEmail` (`DEMO_EMAIL`). Any non-demo `token` cookie is rejected (`401 UNAUTHORIZED`).
   - **Otherwise:** passes `new AppError('UNAUTHORIZED', 401, 'Not logged in')` (or `'Session expired or invalid, please log in again'` when an invalid Bearer/cookie was supplied).
   - No downstream module (`transactions`, `categories`, `clients`, `dashboard`, `bills`, `tasks`, `budgets`, `expenses`, `account` exports) needs to change how it reads `req.user.id` or scopes queries by `userId`.

```mermaid
sequenceDiagram
  participant B as Browser (@clerk/react)
  participant C as Clerk FAPI
  participant V as Vite dev / Vercel (/api rewrite)
  participant E as Express (@clerk/express)
  participant D as PostgreSQL

  B->>C: Sign in / Sign up (password, Google, OTP, MFA)
  C-->>B: Short-lived session JWT + __session cookie
  B->>V: GET /api/auth/me (Authorization: Bearer <jwt>)
  V->>E: Forward (/api/*)
  E->>E: clerkMiddleware() verifies JWT & authorizedParties
  E->>E: protect() reads getAuth(req).userId
  alt First sign-in (clerkUserId not in DB)
    E->>C: clerkClient.users.getUser(clerkUserId)
    C-->>E: Verified primary email + name
    E->>D: Link existing User by verified email OR create User + default categories
  else Existing Clerk user
    E->>D: User.findUnique({ where: { clerkUserId } })
  end
  E-->>B: 200 { data: { user } } (our internal User id, mood, isDemo, etc.)
```

---

## 5. User Migration & Account Linking

### 5.1 Prisma Schema (`backend/prisma/schema.prisma`)
Add a nullable unique `clerkUserId` column to `User` (expand-first, keeping `passwordHash` and `googleId` nullable during rollout):
```prisma
clerkUserId String? @unique // Clerk's user_... ID
```
Migration name: `add_clerk_user_id`.

### 5.2 Linking & Provisioning Rules (`auth.service.js` → `resolveClerkUser`)
When `protect` sees a verified `clerkUserId` (`auth.userId`):
1. **Fast path:** `prisma.user.findUnique({ where: { clerkUserId } })`. If found, return it immediately (zero Clerk API network calls on normal requests).
2. **First sign-in (`clerkUserId` not in DB):**
   - Call `clerkClient.users.getUser(clerkUserId)` to inspect the authoritative Clerk user record.
   - Determine verified email: check `clerkUser.primaryEmailAddress` (if `verification?.status === 'verified'`), else reject with `403 EMAIL_NOT_VERIFIED` (`"Please verify your email address to continue."`). Never link or create an account from an unverified email.
   - Normalize `email = verifiedEmail.trim().toLowerCase()`.
   - Run a transaction / conflict-safe lookup:
     - **Case A — Existing `User` with matching `email`:** (covers both password-only accounts and Google-only accounts where `passwordHash` is `null` and `googleId` is set).
       - If `existing.clerkUserId` is already set to a *different* Clerk user ID → throw `409 CONFLICT` (`"This email is already linked to another sign-in account."`) so two Clerk accounts can never hijack one `User`.
       - If `isDemoEmail(existing.email)` → reject linking (`403 DEMO_READ_ONLY`) unless Demo Option B is chosen.
       - Otherwise update `existing` to set `clerkUserId` (and backfill `name` if `existing.name` is null and Clerk has a name). All existing transactions, clients, consultations, bills, tasks, budgets, categories, and mood settings remain intact.
     - **Case B — No matching `email`:** Create a new `User` (`clerkUserId`, `email`, `username: deriveUsername(clerkUser, email)`, `name`, `DEFAULT_CATEGORIES`), matching today's `register` / `googleSignIn` behavior.
   - **Concurrent first-request race (`React` firing `/auth/me` + parallel queries, or double-click):** If `prisma.user.create` or `update` hits `P2002` on `clerkUserId`, re-query `findUnique({ where: { clerkUserId } })` and return the winning row.

### 5.3 Edge Cases
- **Same email on two accounts:** Impossible in PostgreSQL (`User.email` is `@unique`), and blocked across Clerk accounts by checking `existing.clerkUserId && existing.clerkUserId !== clerkUserId`.
- **Google-only account (`passwordHash: null`, `googleId` set):** Linked seamlessly on first Clerk sign-in (via Google or email verification in Clerk) because Clerk verifies the email and matches `User.email`.
- **User changes their email in Clerk:** Because all lookups use `clerkUserId` (not email), the user never loses access to their data. In `GET /api/auth/me`, if the user has a `clerkUserId`, optionally compare/sync the verified primary email from `clerkClient.users.getUser` when `?sync=1` or on profile load — if the new email is already taken by a *different* `User` row (`P2002`), leave the DB email unchanged (or return a safe 409 on explicit email sync) rather than merging accounts.

---

## 6. Demo Account Options (Pick & Trade-off)

| Option | How it works | Pros | Cons |
|---|---|---|---|
| **Option A (Recommended): Keep local `httpOnly` cookie login strictly for `DEMO_EMAIL`** | Add `POST /api/auth/demo` (or keep `POST /api/auth/login` restricted strictly to `isDemoEmail`). Frontend Welcome/Login page has a "Try live demo" button (or demo credentials) that hits it and sets the existing `httpOnly` `token` cookie. `protect` accepts Clerk session OR demo-only `token` cookie. | Completely isolated from Clerk rate limits, bot/Turnstile challenges, and Client Trust checks across recruiters' shared IPs/browsers. Guarantees nobody can reset the demo password or change demo email in Clerk. Zero demo MAU usage in Clerk. | Keeps ~30 lines of signed-cookie code (`JWT_SECRET` + `bcryptjs`) for the demo account only. |
| **Option B: Make `demo@example.com` a Clerk user** | Seed a real Clerk user for `demo@example.com`, have recruiters sign in via Clerk UI. | Single auth mechanism; removes `jsonwebtoken`/`bcryptjs` from backend completely. | Clerk bot protection / Client Trust / IP checks can challenge recruiters on a shared public login; Clerk's `<UserProfile />` or forgot-password could let a visitor alter/lock the shared Clerk user unless disabled via Clerk API/webhooks. |

**Recommendation:** **Option A.** It preserves recruiter frictionless access and makes demo-account takeover via Clerk impossible.

---

## 7. Sign-In Screen & Onboarding Approach (Pick & Trade-off)

| Approach | How it works | Pros | Cons |
|---|---|---|---|
| **Option A (Recommended): Themed Clerk `<SignIn />` & `<SignUp />`** | Mount `<SignIn />` and `<SignUp />` inside our `.auth` / `.auth__card` Lab notebook layout (`AuthPage.jsx`), styled via Clerk's `appearance` prop (`variables` + `elements` bound to `--bg`, `--surface`, `--text`, `--border`, `--tint`, `--font-body`, `--font-mono`; no default Clerk purple). | Gives password reset, email verification, Google OAuth, and (on Pro) MFA/passkeys out of the box with zero custom auth state bugs or Turnstile integration work. | Clerk card layout is Clerk's structure (though colors, borders, inputs, buttons, and typography match Lab notebook). |
| **Option B: Custom forms with `useSignIn()` / `useSignUp()`** | Keep our exact custom `<Field>` inputs and build every Clerk state transition manually. | Exact pixel match to current `AuthPage.jsx`. | Requires building and maintaining verification-code steps, forgot/reset password, OAuth callbacks, MFA/passkey screens, and bot-protection handling — negating the main reason to adopt Clerk. |

**Recommendation:** **Option A.** Theme `<SignIn />` and `<SignUp />` to match Lab notebook (`appearance` tokens + custom `.auth` wrapper with `Back` link, breadcrumb, and `Welcome back.` / `Create your account.` heading).

### Preserving Step 2 of Register (Mood Picker) & One-Time Prompt
- Configure `<SignUp forceRedirectUrl="/onboarding/mood" fallbackRedirectUrl="/" />` (or detect `!user.moodChosenAt` immediately on `/onboarding/mood` / inside `AppShell`):
  - Add a protected route `/onboarding/mood` (wrapped in `RequireAuth`, outside `AppShell`) that renders the full-screen `.auth__card` `"2 of 2 · What kind of person are you?"` `MoodChooser` if `!user.moodChosenAt`, and redirects to `/` once saved (or if already chosen).
  - Keep `MoodPrompt` inside `AppShell` as well, so any existing user whose `moodChosenAt` is `null` (e.g., signing in via `/login` for the first time with Clerk) still gets the one-time modal prompt!

---

## 8. Endpoints & Database Columns Lifecycle

### Backend Endpoints
- **Removed:**
  - `POST /api/auth/register`
  - `POST /api/auth/google`
  - `POST /api/auth/password`
  - `POST /api/auth/login` (if Option A uses a dedicated `POST /api/auth/demo`; or kept strictly for `DEMO_EMAIL` — see `DECISION NEEDED #2`)
- **Kept:**
  - `POST /api/auth/demo` (Option A) — issues `token` cookie for `DEMO_EMAIL` (rate-limited by `limiters.auth`, 10/min/IP).
  - `POST /api/auth/logout` — clears the `token` cookie (demo session); frontend also calls Clerk `signOut()` when signed in with Clerk.
  - `GET /api/auth/me` — returns `{ data: { user } }` from PostgreSQL (`publicUser` drops `hasPassword` / `googleLinked` or keeps safe flags; see Profile decision).
  - `PATCH /api/auth/profile` — updates `name`, `username`, `avatar` on our `User` row (blocked for `isDemo`).
  - `PATCH /api/auth/preferences` — updates `mood`, `effects`, `moodChosenAt` (blocked for `isDemo`).
  - `GET /api/account/export/:dataset` — unchanged (CSV export).
  - `DELETE /api/account` — deletes `User` in PostgreSQL (cascade) **and** deletes the user in Clerk (`await clerkClient.users.deleteUser(user.clerkUserId)` when `clerkUserId` is present; blocked for `isDemo`).
    - Confirmation check: still requires typing `email` to match `user.email` (`account.schema.js`), plus verifies recent session / re-authentication if required (`DECISION NEEDED #4`). Removes `password` field check since Clerk owns passwords.

### `passwordHash` and `googleId` Columns
- **Recommendation: Keep `passwordHash` and `googleId` (nullable) in this migration** while adding `clerkUserId`.
  - Why: Expand → migrate → contract (`docs/DEPLOY.md` §9). If Option A is chosen, `passwordHash` also remains usable for `demo@example.com`. Drop `googleId` (and `passwordHash` if demo moves off passwordHash) in a later cleanup migration after Clerk is stable in production.

---

## 9. Rollback Plan
1. Because `passwordHash` and `googleId` stay untouched in PostgreSQL during this change, reverting the branch/deploy (Render rollback + Vercel promote previous deploy) immediately restores the legacy cookie/Google login with **zero schema rollback** needed (`clerkUserId` is nullable and ignored by the old code).
2. Any brand-new user who signed up *after* the Clerk rollout has `passwordHash = null` and `googleId = null`; if rolled back, they would sign in via Google (if using the same Gmail) or be added manually.

---

## 10. File-by-File Plan

### Backend (`backend/`)
- **Modify:**
  - `prisma/schema.prisma` + new migration `add_clerk_user_id` (`User.clerkUserId String? @unique`).
  - `src/config/env.js`: add `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` (required outside test or validated via zod; optional/mocked in test setup), `CLERK_JWT_KEY` (optional, for networkless verification); keep `JWT_SECRET` (for `anonId.js` HMAC + Option A demo cookie) — or rename/retain cleanly; remove `GOOGLE_CLIENT_ID`.
  - `src/app.js`: mount `clerkMiddleware({ authorizedParties: env.corsOrigins })` before `/api` routes; adjust `/api/auth` routes.
  - `src/middleware/auth.js`: replace `protect` to use `getAuth(req)` + `authService.resolveClerkUser(auth.userId)`, with Option A fallback for `isDemoEmail` cookie; remove `setAuthCookie`/`clearAuthCookie` only if Option B is chosen (keep for Option A).
  - `src/middleware/rateLimit.js`: update `userOrIp(req)` to check `getAuth(req)?.userId` first (`user:clerk:${userId}`), then demo cookie, then `ip`.
  - `src/modules/auth/auth.routes.js`, `auth.controller.js`, `auth.service.js`, `auth.schema.js`: remove register/google/password routes; add `resolveClerkUser` (verified-email link or create with `DEFAULT_CATEGORIES`); keep `me`, `updateProfile`, `updatePreferences`, `logout`, and demo login (Option A).
  - `src/modules/account/account.schema.js`, `account.service.js`: remove password check from `deleteAccount` (keep typed `email` confirmation; add Clerk re-auth check if chosen); call `clerkClient.users.deleteUser(user.clerkUserId)` when deleting a Clerk-backed user (delete Clerk user or DB inside a clear order — see test plan).
  - `tests/setup.js`, `tests/helpers.js`: configure test env vars (`CLERK_SECRET_KEY` dummy/mock, `CLERK_PUBLISHABLE_KEY`), update `signup()` test helper to seed/sign in via mocked Clerk `getAuth` / test token helper.
  - `src/modules/auth/*.test.js`, `src/modules/account/account.test.js`, `src/lib/loginGuard.test.js` (remove or scope `loginGuard` if password login is removed): update tests for Clerk flows.
- **Remove (if Option A keeps `demo.js`, remove Google/password-login-only files):**
  - `src/lib/googleAuth.js` and `src/modules/auth/google.test.js`
  - `src/lib/loginGuard.js` and `loginGuard.test.js` (unless kept for demo — demo never locked anyway, so `loginGuard` is obsolete once password login moves to Clerk).

### Frontend (`frontend/`)
- **Modify:**
  - `src/main.jsx`: wrap `<App />` in `<ClerkProvider publishableKey={...} afterSignOutUrl="/welcome" appearance={...}>`.
  - `src/api/client.js`: attach Clerk `getToken()` via an async request interceptor (`Authorization: Bearer <token>`) registered from a small auth bridge inside `<ClerkProvider>`.
  - `src/api/index.js`: remove `authApi.register`, `authApi.login` (or replace with `authApi.demo`), `authApi.google`, `authApi.changePassword`; update `accountApi.export` to fetch blob via axios.
  - `src/app/useAuth.js`: `useCurrentUser` waits for Clerk `isLoaded` (if `!isSignedIn` and no demo session, returns `null` without firing unauthenticated `/auth/me` loops, or calls `/auth/me` when Clerk signed in or demo flag active); `useLogout` calls Clerk `signOut()` + `authApi.logout()` + clears Query cache & mood cache; remove `useLogin`, `useGoogleSignIn`, `useChangePassword`.
  - `src/app/App.jsx`: add `/onboarding/mood` route; handle `/login/*` and `/register/*` wildcard routes if Clerk `<SignIn routing="path" path="/login" />` / `<SignUp routing="path" path="/register" />` are used (for multi-step callbacks like SSO/email verification).
  - `src/features/auth/AuthPage.jsx`, `auth.css`: render themed Clerk `<SignIn />` / `<SignUp />` inside `.auth__card` (plus Option A "Try Demo" link/button if desired).
  - `src/features/profile/ProfilePage.jsx`: keep `DetailsCard` (name, username, avatar) or integrate Clerk `<UserProfile />` for email/password/MFA/passkeys (`DECISION NEEDED #3`); remove `PasswordCard` & `Google` status row.
  - `src/features/settings/SettingsPage.jsx`: switch `ExportCard` CSV button to authenticated blob download; remove password input from `DeleteForm` (keep typed email confirmation).
  - `src/lib/config.js`: replace `GOOGLE_CLIENT_ID` with `CLERK_PUBLISHABLE_KEY`.
  - `frontend/vercel.json`: update `Content-Security-Policy` for Clerk FAPI, `challenges.cloudflare.com`, `*.protect.clerk.com`, `img.clerk.com`, `clerk-telemetry.com`, `worker-src 'self' blob:`, and remove Google GSI origins if no longer loaded directly by our frontend.
- **Remove:**
  - `src/components/GoogleButton.jsx`

### Config, CI & Docs
- **Modify:** `.env.example`, `backend/.env.example`, `frontend/.env.example` (new or root `.env.example`), `docker-compose.yml`, `deploy/projects_cs-root/render.yaml`, `deploy/projects_cs-root/.github/workflows/expense-tracker-ci.yml` (CI test env vars), `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/DEPLOY.md`, `SECURITY.md`.

---

## 11. Dependencies & Environment Variables (Approval Required)

### Packages to Add (Waiting for User Approval)
1. **Frontend (`frontend/package.json`): `@clerk/react`**
   - *Why needed:* Official current Clerk React SDK for Vite SPAs (`<ClerkProvider>`, `<SignIn />`, `<SignUp />`, `useAuth()`, `signOut()`). (`@clerk/clerk-react` is deprecated.)
   - *Why the current stack can't do it:* Custom forms + `axios` cannot provide Clerk's hosted session lifecycle, short-lived JWT auto-refresh, OAuth callbacks, email verification, password reset, MFA, passkeys, and Turnstile bot protection without reimplementing Clerk's FAPI client.
2. **Backend (`backend/package.json`): `@clerk/express`**
   - *Why needed:* Official Express middleware (`clerkMiddleware()`, `getAuth(req)`, and `clerkClient` for fetching verified emails on first sign-in and deleting Clerk users on `DELETE /api/account`).
   - *Why the current stack can't do it:* `jsonwebtoken` alone does not implement Clerk's JWKS caching/rotation, `azp` authorized-party verification, `__session` + `Bearer` extraction, or Clerk Backend API user lookup/deletion.

*(Note: Once migrated, `bcryptjs` and `jsonwebtoken` can only be removed if Demo Option B is chosen; under Option A they stay for the demo account.)*

### Environment Variable Names (Never Put Secrets in Git)
- **Backend (`backend/.env.example`, Render):**
  - `CLERK_PUBLISHABLE_KEY`
  - `CLERK_SECRET_KEY`
  - `CLERK_JWT_KEY` *(optional — enables networkless JWT verification)*
  - `JWT_SECRET` *(kept for `anonId` HMAC & Option A demo cookie)*
  - `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, `TRUST_PROXY`, `SENTRY_DSN`, `PORT`, `NODE_ENV`
  - *(Removed: `GOOGLE_CLIENT_ID`)*
- **Frontend (`.env.example` / `frontend/.env.example`, Vercel):**
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_PROXY_TARGET` *(dev/Docker only)*
  - *(Removed: `VITE_GOOGLE_CLIENT_ID`)*

---

## 12. Test Plan (`backend/` Vitest + Supertest)
Mock Clerk verification / `clerkClient` cleanly at the boundary (just like `getKeys` is injected in `googleAuth.js` today) against the real PostgreSQL test DB:
1. **`protect` middleware:**
   - Valid Clerk session (`auth.userId` present) resolves our internal `User` and sets `req.user.id`.
   - Missing session → `401 UNAUTHORIZED`.
   - Invalid / expired / untrusted Clerk session → `401 UNAUTHORIZED`.
2. **Account linking & creation:**
   - First sign-in with verified email matching an existing `User` (password-based or Google-only) sets `clerkUserId` and keeps all existing data/categories.
   - First sign-in with a new verified email creates a new `User` + all 10 `DEFAULT_CATEGORIES`.
   - Unverified email in Clerk is **never** linked (`403 EMAIL_NOT_VERIFIED`).
   - Email already linked to a different `clerkUserId` fails safely (`409 CONFLICT`) without leaking or merging data.
   - User who later changes email in Clerk still resolves to the same `User` via `clerkUserId`.
3. **User isolation:** All existing module tests (`transactions`, `clients`, `budgets`, `bills`, `tasks`, `dashboard`, `account`) continue passing — another user's record still returns `404`.
4. **Demo account:** Demo login sets demo access; `isDemo === true`; `PATCH /api/auth/profile`, `PATCH /api/auth/preferences`, `PUT/DELETE /api/dashboard/layout`, `PUT/DELETE /api/budgets/:month`, and `DELETE /api/account` all still return `403 DEMO_READ_ONLY`.
5. **Account deletion:** `DELETE /api/account` deletes the PostgreSQL `User` (and cascades all tables) AND calls mocked `clerkClient.users.deleteUser(clerkUserId)`.
6. **Checks before finishing:** `npm test` and `npm run lint` in `backend/`, and `npm run build` + `npm run lint` in `frontend/`.

---

## 13. Clerk Documentation Links Referenced
- Clerk React (Vite) Quickstart: https://clerk.com/docs/quickstarts/react
- Clerk React SDK Reference (`@clerk/react`): https://clerk.com/docs/reference/react/overview
- Clerk Express SDK (`@clerk/express`, `clerkMiddleware`, `getAuth`, `clerkClient`): https://clerk.com/docs/reference/express/overview
- Clerk Session Tokens & Verification (`__session` cookie vs `Bearer`, `jwtKey`, `authorizedParties`): https://clerk.com/docs/backend-requests/handling/manual-jwt
- Clerk Appearance & Theming (`appearance` prop): https://clerk.com/docs/customization/overview
- Clerk Content Security Policy (CSP) Headers: https://clerk.com/docs/security/clerk-csp
- Clerk Pricing (Free vs Pro for MFA & Passkeys): https://clerk.com/pricing

---

## 14. Approved Decisions (Dec 2026)

- **Decision #1 (Plan):** Start on the **Free plan** (no production MFA or passkeys yet).
- **Decision #2 (Demo account):** **Option A** — demo keeps its own `httpOnly` cookie login (`POST /api/auth/demo`, plus a "Try demo" button).
- **Decision #3 (Profile UI):** Keep `DetailsCard` (name, username, avatar); replace `SignInCard` and `PasswordCard` with a button that opens Clerk's `<UserProfile />`.
- **Decision #4 (Delete account):** Typing the account email is enough (deleted in PostgreSQL first, then Clerk; Clerk failure is logged with `anonUserId` and still returns 204).
- **Startup & test safety:** Outside `NODE_ENV=test`, the server fails to start if `CLERK_SECRET_KEY` (or `CLERK_PUBLISHABLE_KEY`) is missing; tests replace Clerk with a mock and never skip `protect`.
- **Email sync:** On `GET /api/auth/me`, copy the verified primary email from Clerk into `User.email`; if another user already owns that email, keep the old one.
- **Observability:** Verify via tests that `Authorization` headers and `__session` cookies never reach request logs or Sentry (`scrub.js`).
