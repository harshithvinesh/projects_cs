# API: Personal Finance Dashboard

Base URL: `/api` (in production, Vercel rewrites it to the Render service). JSON only, except uploads (`multipart/form-data`).

## As built
| Method | Path | Auth | Notes (file) |
|---|---|---|---|
| POST | `/api/auth/register` | — | `{email, password, username?}` → 201. No validation (`backend/controllers/authController.js`) |
| POST | `/api/auth/login` | — | → `{success, token, user}` |
| GET | `/api/auth/me` | Bearer | Returns the token's contents (`backend/routes/authRoutes.js`) |
| POST | `/api/expenses` | Bearer | Create (`backend/controllers/expenseController.js`) |
| GET | `/api/expenses` | Bearer | All of the user's expenses, no filter or pagination |
| GET | `/api/expenses/summary` | Bearer | `{totalSpent, breakdown[]}` by category |
| PUT / DELETE | `/api/expenses/:id` | Bearer | Ownership is checked first |

**Gaps:** `PUT /auth/profile` is called by the frontend (`frontend/src/services/api.js`) but doesn't exist. `getExpenses` (with filters) is never routed, and it has a `data`/`date` typo. Response shapes aren't consistent (`{success, data}` vs `{success, token}`). There's no validation, rate limiting or health check.

## 1. Conventions
- **Success:** `200/201 { data, meta? }`. **Error:** `{ error: { code, message, details? } }`.
- **Error codes:** `VALIDATION_ERROR 400`, `UNAUTHORIZED 401`, `FORBIDDEN 403`, `NOT_FOUND 404` (also used for another user's records, so we don't reveal they exist), `CONFLICT 409`, `RATE_LIMITED 429`, `AI_UNAVAILABLE 503`, `INTERNAL 500`.
- **Money:** `amountPaise` is an integer. **Dates:** ISO 8601. Date ranges `from`/`to` are worked out in IST.
- **Pagination:** `?limit=20&cursor=<id>` → `meta: { nextCursor }`. Limit is at most 100.
- **Validation:** a zod schema for every body, query and param. Unknown fields are removed.

## 2. Endpoints

### Health and auth
| Method | Path | Auth | Request | Response | Errors |
|---|---|---|---|---|---|
| GET | `/health` | — | — | `{data:{ok:true}}` | — |
| POST | `/auth/register` | — | `{email, password(8–72), name?}` | 201 `{data:{user}}` + cookie | 400, 409 email taken |
| POST | `/auth/login` | — | `{email, password}` | `{data:{user}}` + `token` cookie (httpOnly, SameSite=Lax, Path=/api, 1 day). The token is never in the body | 400, 401 (generic message) |
| POST | `/auth/logout` | cookie | — | 204, cookie cleared | — |
| GET | `/auth/me` | cookie | — | `{data:{user}}` (from the database; includes `mood`, `effects`, `moodChosenAt`, as do login, register and Google sign-in) | 401 |
| POST | `/auth/google` | — | `{credential}`: the ID token from Google's "Sign in with Google" button | `{data:{user, created}}` + `token` cookie. Verified against Google's public keys (RS256, `aud` = `GOOGLE_CLIENT_ID`, issuer, expiry, `email_verified`). Links to an existing account with the same email; otherwise creates one (no password) | 400, 401 bad token, 503 `GOOGLE_NOT_CONFIGURED` |
| PATCH | `/auth/preferences` | cookie | `{mood?, effects?}`, at least one; `mood` one of `RAINY SUNNY SPRING AUTUMN WINTER NIGHT CLASSIC`. Saving `mood` sets `moodChosenAt` | `{data:{user}}` | 400, 403 `DEMO_READ_ONLY` (the demo keeps its mood in the browser tab) |
| PATCH | `/auth/profile` | cookie | JSON `{name?, username?, avatar?}`; `avatar` is a `data:image/(jpeg\|png\|webp);base64,…` URL ≤ 200 KB (the browser resizes to 256×256 first), or `null` to remove | `{data:{user}}` | 400 |
| POST | `/auth/password` | cookie | `{currentPassword?, newPassword(8–72)}`; `currentPassword` required when the account already has one | 204 | 400 (including a wrong current password, as a field error, so the session is never treated as expired) |
| POST | `/auth/ingest-token` | cookie | — | `{data:{token}}` **shown once**; replaces the old token | — |

### Account (F12: export and delete)
| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/account/export/:dataset` | cookie | `dataset` = `transactions` \| `sessions` \| `clients` \| `bills` \| `tasks` \| `categories` \| `budgets` | `text/csv` attachment `kym-<dataset>-<IST date>.csv`, `Cache-Control: no-store`. UTF-8 with BOM, CRLF; amounts as `*_inr` (rupees, 2 decimals) **and** `*_paise`; dates `YYYY-MM-DD HH:mm` IST; text cells starting with `= + - @` get a leading `'` (no spreadsheet formulas) | 400 unknown dataset, 401 |
| DELETE | `/account` | cookie | JSON `{email, password?}`: the account's email typed to confirm; `password` required when the account has one (Google-only accounts confirm with the email) | 204, login cookie cleared. The User row is deleted and every table cascades with it | 400 (`email` or `password` field error), 403 `DEMO_READ_ONLY` for the demo account, 429 |

### Transactions
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/transactions` | `from, to, type?, categoryId?, q?, limit, cursor` | `{data:[tx], meta:{nextCursor}}` |
| POST | `/transactions` | `{type, amountPaise, date, title, categoryId?, merchant?, method?, note?, items?[]}` | 201 `{data:tx}` (source = MANUAL) |
| GET | `/transactions/:id` | — | `{data: tx + items}` |
| PATCH | `/transactions/:id` | any editable field | `{data:tx}` |
| DELETE | `/transactions/:id` | — | 204 |

### Clients and consultations
| Method | Path | Request | Response |
|---|---|---|---|
| GET / POST | `/clients` | `{name, phone?, note?, tdsRateBp?}` | list / 201 (409 if the name already exists). `tdsRateBp`: TDS the client deducts in basis points, 0–5000, default 1000 (10%) |
| PATCH / DELETE | `/clients/:id` | — | — |
| GET | `/consultations` | `from, to, clientId?, status?` | list |
| POST | `/consultations` | `{clientId, date, feePaise, tdsPaise?, status, note?}` | 201. `tdsPaise` left out → `round(fee × client rate / 10000)`. If `PAID`, an INCOME transaction for **fee − TDS** (what you received) is created and linked. 400 if TDS > fee |
| PATCH | `/consultations/:id` | e.g. `{status:"PAID"}`, `{feePaise}`, `{tdsPaise}` | Keeps the linked income (fee − TDS) in step: PAID creates or updates it, anything else removes it. TDS is never recalculated on edit; a change leaving TDS above the fee → 400 `TDS_TOO_HIGH` |
| DELETE | `/consultations/:id` | — | 204; its income transaction is removed too |

Deleting a consultation's income transaction directly sets that consultation back to `UNPAID`. Deleting a client deletes its consultations but keeps income already received.

### Bills (F18 "You pay")
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/bills` | — | `{data:[bill]}`: unpaid first by `dueDate`, then the rest; each with `category` and `paidRecently` (paid in the last 7 days) |
| POST | `/bills` | `{title, amountPaise, dueDate, repeat?: NONE\|MONTHLY, categoryId?, method?, note?}` | 201 `{data:bill}` |
| PATCH | `/bills/:id` | any of the above | `{data:bill}` |
| DELETE | `/bills/:id` | — | 204 (an expense already created by paying is kept) |
| POST | `/bills/:id/pay` | — | `{data:bill}`: creates the EXPENSE; MONTHLY rolls `dueDate` one month; 409 `ALREADY_PAID` for a paid one-off bill |
| POST | `/bills/:id/unpay` | — | `{data:bill}`: deletes that expense and restores `dueDate`; 409 `NOT_PAID` if there is nothing to undo |

### Tasks (F19 "To do")
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/tasks` | `done=false\|true\|all` (default `all`) | `{data:[task]}`: open first (by `dueDate`, then newest), with `client {id,name}` |
| POST | `/tasks` | `{title, clientId?, dueDate?}` | 201 `{data:task}` |
| PATCH | `/tasks/:id` | `{title?, clientId?, dueDate?, done?}` | `{data:task}`; `done` sets or clears `doneAt` |
| DELETE | `/tasks/:id` | — | 204 |

Another user's bill, task or client always gives 404.

### Budgets (monthly budget, part of F11)
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/budgets` | `from`, `to` = `YYYY-MM` (default: the 6 months up to this IST month; at most 24 months; within 24 months back to 12 ahead) | `{data:[{month, amountPaise\|null, source:'set'\|'carried'\|'none', oneOff}]}`, one per month, oldest first |
| PUT | `/budgets/:month` | `{amountPaise (100–1,000,000,000), oneOff}`: `oneOff:false` = every month from this one on, `true` = this month only | `{data:entry}` |
| DELETE | `/budgets/:month` | — | 204 (also when nothing was set); the month inherits again |

Budgets are keyed by the logged-in user and the month, so another user's are never reachable. The demo account gets 403 `DEMO_READ_ONLY` on PUT and DELETE.

### Categories
| Method | Path | Notes |
|---|---|---|
| GET / POST | `/categories` | `{name, kind, color?, icon?, rules?[]}` |
| PATCH / DELETE | `/categories/:id` | Delete → its transactions become uncategorized (needs `?confirm=true`) |

### Dashboard
| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/dashboard/summary` | `from, to` (both or neither; default = current IST month) | `{from, to, clients, consultations, earnedPaise, spentPaise, savedPaise, previous:{…same}, change:{clients, earned, spent, saved}}`. `clients` = distinct clients; cancelled sessions are excluded; `change` is % vs the equally long previous period, or `null` |
| GET | `/dashboard/trend` | `months=12` (1–24) | `[{month:"2026-12", clients, consultations, earnedPaise, spentPaise}]`, oldest first |
| GET | `/dashboard/latest-purchase` | — | Latest EXPENSE transaction with `category` and `items[]`, or `null` |
| GET | `/dashboard/recent-purchases` | `limit=10` (1–50) | Latest EXPENSE transactions with `category`, `items[]` and `spark`: 30 daily totals (paise) for that category, oldest first; `null` if uncategorised |
| GET | `/dashboard/categories` | `from, to` (as summary), `limit=5` (1–10) | `[{categoryId, name, spentPaise}]`: EXPENSE totals per category, largest first; uncategorised spend is `{categoryId:null, name:"Uncategorized"}` |
| GET | `/dashboard/tds` | `from, to` (both required) | `{totalPaise, clients:[{clientId, name, tdsPaise}]}`: TDS on PAID sessions dated in `[from, to)`, per client, largest first (PRD F13; the Overview sends the current FY) |
| GET | `/dashboard/year` | `fy` (optional, start year of an Indian FY, 2000 up to the current FY; default = current FY) | `{fy, from, to, monthsIn, clients, consultations, months:[{month, earnedPaise, spentPaise, topCategory\|null}] (12, April first), totals:{earnedPaise, spentPaise, savedPaise}, categories:[{categoryId, name, spentPaise, lastYearPaise}] (top 5), clientEarnings:[{clientId, name, earnedPaise}], otherIncomePaise, heat:[7][6] (Mon–Sun × 4-hour slots, IST, spend in paise), tdsPaise}`. Cancelled sessions excluded; a past FY has `monthsIn` 12. Errors: 400 `VALIDATION_ERROR` (fy in the future or not a whole number). Used by the Autumn Analytics page |
| GET | `/dashboard/layout` | — | The account's Overview layout `{v:1, desktop:[{id,x,y,w,h}], phone:[id]\|null}`, or `null` (= default layout) |
| PUT | `/dashboard/layout` | body: the layout | Saves it and returns it. 12 columns: `x+w ≤ 12`, `w` 1–12, `h` 1–12, `y` 0–500, ≤ 30 widgets, no duplicates, `phone` lists the same ids as `desktop`. Ids: `earned, spent, saved, bars, heat, dues, todo, latest, recent, topcats, yoy, tds`. Errors: 400 `VALIDATION_ERROR`, 403 `DEMO_READ_ONLY` (shared demo account) |
| DELETE | `/dashboard/layout` | — | Back to the default layout, `204`. 403 `DEMO_READ_ONLY` for the demo account |

### Ingest (data import)
| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/ingest/sms` | **`X-Ingest-Token`** | `{text, sender, receivedAt}` | 202 `{data:{status:"queued"\|"duplicate"\|"ignored"}}` |
| POST | `/ingest/statement` | cookie | multipart `file` (csv/xls/xlsx ≤5MB) | 201 `{data:{jobId, counts}}` |
| POST | `/ingest/receipt` | cookie | multipart `image` (jpg/png/webp ≤5MB) | 201 `{data:{jobId, item}}` |
| POST | `/ingest/text` | cookie | `{text ≤300 chars}` | 201 `{data:{item}}` (a preview; nothing saved as a transaction) |
| GET | `/ingest/items` | cookie | `status=PENDING&limit&cursor` | Import inbox list |
| POST | `/ingest/items/:id/confirm` | cookie | optional changes `{type, amountPaise, date, categoryId, title, items[]}` | 201 `{data:tx}` |
| POST | `/ingest/items/:id/skip` | cookie | — | 204 |
| POST | `/ingest/items/confirm-bulk` | cookie | `{ids[] ≤100}` | `{data:{confirmed, failed}}` |

`/ingest/sms` only accepts known SBI sender IDs (a configurable list); anything else gets `ignored`. The token is checked by its hash, using a timing-safe comparison.

## 3. Login (auth) sequence

```mermaid
sequenceDiagram
  participant B as Browser
  participant V as Vercel (/api rewrite)
  participant A as API
  participant D as PostgreSQL
  B->>V: POST /api/auth/login {email, password}
  V->>A: forward
  A->>A: zod validate + rate limit (10/min/IP)
  A->>D: find user by email
  A->>A: bcrypt.compare
  A-->>B: 200 {user} + Set-Cookie: token (httpOnly, Secure, SameSite=Lax)
  B->>V: GET /api/dashboard/summary (cookie sent automatically)
  V->>A: forward
  A->>A: protect: verify JWT → req.user.id
  A->>D: queries filtered by userId
  A-->>B: 200 {data}
```

## 4. Rate limits
| Scope | Limit |
|---|---|
| `/auth/login`, `/auth/register`, `/auth/google`, `/auth/password`, `DELETE /account` | 10 per minute per IP |
| `/ingest/text`, `/ingest/receipt` (AI) | `AI_DAILY_LIMIT` per user per day (default 30) |
| `/ingest/sms` | 120 per hour per token |
| Everything else | 300 per 15 min per user |

## 5. External APIs
| Service | Used by | Notes |
|---|---|---|
| Claude (Anthropic) | `ingest/text`, `ingest/receipt`, unclear SMS and statement lines | Structured JSON output, checked with zod. Model set by `AI_MODEL` (a small, low-cost model by default). Timeout 20 s → `AI_UNAVAILABLE`; the item stays available for manual entry |

## 6. Environment variables
`PORT`, `NODE_ENV`, `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT`, `SBI_SENDER_IDS`. Values never go in git. See `.env.example`.
