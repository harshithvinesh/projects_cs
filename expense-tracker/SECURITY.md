# Security

Know Your Money stores personal financial data, so security is part of every change. Rules for code are in `docs/AGENTS.md`; how it is deployed is in `docs/DEPLOY.md`.

## Reporting a problem
Please **don't open a public issue** for a security bug. Email the maintainer (address on the GitHub profile) with steps to reproduce. You'll get a reply within 3 days, and credit once it's fixed if you'd like.

## What protects users today
- **Login:** bcrypt (cost 10, light enough for a free-tier server; older cost-12 hashes are upgraded on the next successful login); the session is an `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie that JavaScript can't read; `JWT_SECRET` is required, no fallback. Google sign-in tokens are checked for signature, audience, issuer, expiry and verified email.
- **Guessing and abuse:** per-IP limits on login/register (10/min); per-user (or per-IP) limit on the rest (300/15 min); an email is locked for 15 minutes after 5 wrong passwords within the current and previous 15-minute windows, whether or not it exists (no account discovery; only a keyed hash of the email is stored); limits and locks are kept in Postgres, so every API copy shares them and restarts don't reset them; same error and timing for unknown email and wrong password.
- **Data isolation:** every query is filtered by the logged-in user; another user's record is always 404. Tests prove it for every module.
- **Input:** zod validation on every route; size limits on request bodies; Prisma parameterised queries (no SQL injection); React escapes output.
- **Database rules:** foreign keys with cascades; CHECK constraints (amounts > 0); unique keys stop duplicate imports.
- **Browser:** strict Content-Security-Policy (only our scripts + Google sign-in), HSTS, `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, Permissions-Policy (`frontend/vercel.json`); API headers via helmet; CORS limited to the site; no source maps in production.
- **Supply chain:** CI runs tests, `npm audit` and GitHub CodeQL on every push; Dependabot proposes updates weekly.
- **Error reports:** Sentry (when `SENTRY_DSN` is set) receives only the error type and code, stack, route without query string, request ID and an anonymous user ID. Never request bodies, cookies, headers, emails, IPs, amounts or error messages. Logs follow the same rule.
- **Never stored:** bank passwords, full account or card numbers, OTPs, balances. Secrets live only in hosting settings, never in git.

## Known, accepted risks
| Item | Why accepted | Plan |
|---|---|---|
| 4 *high* `npm audit` advisories in the **Prisma CLI** (`deepmerge-ts`, `effect`, via `@prisma/config`) | Only used by the migration/generate tooling, never on the request path; no user input reaches it | Upgrade to Prisma 7 in its own change (breaking). CI blocks on *critical* for the backend until then |
| Rate limits and the login lock fail open if the database errors | If Postgres is down the app is down too; failing closed would lock everyone out when it returns | Each failure is logged; Sentry gets one report per 5 minutes |
| Old MongoDB credentials in `projects_cs` git history | History can't be un-published | **Rotate/delete them** (DEPLOY.md §1) |

## Incident plan (if something leaks or looks wrong)
1. **Contain:** rotate the exposed secret right away: database password (Neon/Supabase), `JWT_SECRET` (Render → regenerate; this logs everyone out), Google client (only if the *secret* leaked; the ID is public).
2. **Stop the bleeding:** if data is being read wrongly, suspend the Render service (the website keeps working, the API goes offline) until fixed.
3. **Find out:** Render logs + database logs: what, since when, which users.
4. **Fix and test:** patch, add a test that would have caught it, deploy through CI.
5. **Tell people:** if personal data was exposed, inform affected users and, under India's DPDP Act, the Data Protection Board, without delay.
6. **Write it down:** a short note in `docs/` on cause and the change that prevents it.
