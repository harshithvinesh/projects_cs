# Security

Know Your Money stores personal financial data, so security is part of every change. Rules for code are in `docs/AGENTS.md`; how it is deployed is in `docs/DEPLOY.md`.

## Reporting a problem
Please **don't open a public issue** for a security bug. Email the maintainer (address on the GitHub profile) with steps to reproduce. You'll get a reply within 3 days, and credit once it's fixed if you'd like.

## What protects users today
- **Login:** Handled by **Clerk** (third-party authentication processor; holds users' emails and sign-in credentials). `@clerk/express` `clerkMiddleware` verifies short-lived RS256 session JWTs (`Authorization: Bearer` or same-origin `__session` cookie) and `authorizedParties` (`FRONTEND_URL`). First-time sign-in links an existing `User` only on a **verified** primary email (`403 EMAIL_NOT_VERIFIED` otherwise). Both `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY` are required on startup. The shared demo account uses a separate demo-only `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie signed with `JWT_SECRET`.
- **Guessing and abuse:** Per-IP limit on demo login and account deletion (10/min); per-user (Clerk user ID or demo ID) or per-IP limit on the rest (300/15 min), kept in Postgres (`RateLimitHit`) so every API copy shares them and restarts don't reset them. Brute-force protection and verification throttling for user logins are handled by Clerk.
- **Data isolation:** every query is filtered by the logged-in user; another user's record is always 404. Tests prove it for every module.
- **Input:** zod validation on every route; size limits on request bodies; Prisma parameterised queries (no SQL injection); React escapes output.
- **Database rules:** foreign keys with cascades; CHECK constraints (amounts > 0); unique keys stop duplicate imports.
- **Browser:** strict Content-Security-Policy (allowing only our app, Clerk FAPI/Turnstile/avatars, and Google fonts), HSTS, `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, Permissions-Policy (`frontend/vercel.json`); API headers via helmet; CORS limited to the site; no source maps in production.
- **Supply chain:** CI runs tests, `npm audit` and GitHub CodeQL on every push; Dependabot proposes updates weekly.
- **Error reports:** Sentry (when `SENTRY_DSN` is set) receives only the error type and code, stack, route without query string, request ID and an anonymous user ID. Never request bodies, `Authorization` headers, `__session` or `token` cookies, query strings, emails, IPs, amounts or error messages. Logs follow the same rule (`scrub.js` and `requestId.js`).
- **Never stored:** bank passwords, full account or card numbers, OTPs, balances. Secrets live only in hosting settings, never in git.

## Known, accepted risks
| Item | Why accepted | Plan |
|---|---|---|
| *High* `npm audit` advisory in the **Prisma CLI** (`deepmerge-ts`, via `@prisma/config`; npm counts it once per package above it). `effect` is patched by an override in `package.json` | Only used by the migration/generate tooling, never on the request path; no user input reaches it | Upgrade to Prisma 7 in its own change (breaking). CI blocks on *critical* for the backend until then |
| Rate limits fail open if the database errors | If Postgres is down the app is down too; failing closed would lock everyone out when it returns | Each failure is logged; Sentry gets one report per 5 minutes |
| Clerk is a third-party auth processor (holds users' emails and login credentials) | Offloads password storage, verification, and session issuance without maintaining custom auth | Only verified primary emails link to existing accounts; `DELETE /api/account` deletes the DB user first, then deletes the Clerk user (failures logged anonymously) |
| Old MongoDB credentials in `projects_cs` git history | History can't be un-published | **Rotate/delete them** (DEPLOY.md §1) |

## Incident plan (if something leaks or looks wrong)
1. **Contain:** rotate the exposed secret right away: `CLERK_SECRET_KEY` (Clerk Dashboard → API keys + Render), database password (Neon/Supabase), `JWT_SECRET` (Render → regenerate; invalidates demo cookies and rotates log HMAC key).
2. **Stop the bleeding:** if data is being read wrongly, suspend the Render service (the website keeps working, the API goes offline) until fixed.
3. **Find out:** Render logs + database logs: what, since when, which users.
4. **Fix and test:** patch, add a test that would have caught it, deploy through CI.
5. **Tell people:** if personal data was exposed, inform affected users and, under India's DPDP Act, the Data Protection Board, without delay.
6. **Write it down:** a short note in `docs/` on cause and the change that prevents it.
