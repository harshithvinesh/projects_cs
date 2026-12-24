# API: Personal Finance Dashboard

Base URL: `/api` (in production, Vercel rewrites it to the Render service). JSON only, except uploads (`multipart/form-data`).

## As built
- **API:** Express 5 modular monolith (`backend/src/modules/*`) under `/api`, validated by zod (`validate` middleware), returning `{ data, meta? }` on success and `{ error: { code, message, details? } }` on errors (`AppError` + central `errorHandler`).
- **Auth:** `@clerk/express` (`clerkMiddleware()` + `getAuth(req)`) verifies Clerk session JWTs (`Authorization: Bearer <jwt>` or `__session` cookie) and `protect` maps `clerkUserId` to our internal PostgreSQL `User`. The shared demo account uses a dedicated demo-only `httpOnly` `token` cookie (`POST /api/auth/demo`).
- **Rate limits & observability:** Shared Postgres rate limits (`RateLimitHit`), `X-Request-Id`, scrubbed JSON request logs (`requestId.js`), and scrubbed Sentry error reporting (`scrub.js`).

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
| POST | `/auth/demo` | — | `{}` | `{data:{user}}` + demo-only `token` cookie (`httpOnly`, `SameSite=Lax`, `Path=/api`, 1 day). Never returns token in body | 400, 429, 503 `DEMO_NOT_AVAILABLE` |
| POST | `/auth/logout` | — | — | 204, demo cookie cleared (frontend also calls Clerk `signOut()`) | — |
| GET | `/auth/me` | Clerk or demo cookie | — | `{data:{user}}` (on first Clerk sign-in, links by verified email or creates `User` + default categories; syncs verified primary email from Clerk unless taken; includes `mood`, `effects`, `moodChosenAt`, `roles`, `rolesChosenAt`, `clientsOn`, `isDemo`) | 401, 403 `EMAIL_NOT_VERIFIED`, 409 `CONFLICT` |
| PATCH | `/auth/preferences` | Clerk or demo cookie | `{mood?, effects?, roles?, clientsOn?}`, at least one; `mood` one of `RAINY SUNNY SPRING AUTUMN WINTER NIGHT CLASSIC`. Saving `mood` sets `moodChosenAt`. `roles` (F31): any of `STUDENT FREELANCER SALARIED INVESTOR`, each once, `[]` = show everything; sets `rolesChosenAt`, adds the income category of a newly picked role (*Pocket money*, *Salary*), and updates `clientsOn`: back to `null` when the freelancer features come on with the roles, `true` when they go off but the account has clients. `clientsOn`: the Clients switch | `{data:{user}}` | 400, 403 `DEMO_READ_ONLY` (the demo keeps its mood and roles in the browser tab) |
| PATCH | `/auth/profile` | Clerk or demo cookie | JSON `{name?, username?, avatar?, upiId?}`; `upiId` is `name@bank` (where invoices ask clients to pay) or `null`; `avatar` is a `data:image/(jpeg\|png\|webp);base64,…` URL ≤ 200 KB (the browser resizes to 256×256 first), or `null` to remove | `{data:{user}}` | 400, 403 `DEMO_READ_ONLY` |

### Account (F12: export and delete)
| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/account/export/:dataset` | Clerk or demo cookie | `dataset` = `transactions` \| `sessions` \| `clients` \| `bills` \| `tasks` \| `categories` \| `budgets` \| `targets` \| `planned-buys` \| `set-asides` \| `invoices` \| `loans` \| `trades` | `text/csv` attachment `kym-<dataset>-<IST date>.csv`, `Cache-Control: no-store`. UTF-8 with BOM, CRLF; amounts as `*_inr` (rupees, 2 decimals) **and** `*_paise`; dates `YYYY-MM-DD HH:mm` IST; text cells starting with `= + - @` get a leading `'` (no spreadsheet formulas) | 400 unknown dataset, 401 |
| DELETE | `/account` | Clerk or demo cookie | JSON `{email}`: the account's current synced email typed to confirm | 204, demo cookie cleared. Deletes the PostgreSQL `User` row first (every table cascades), then deletes the Clerk user (Clerk failures are logged anonymously and do not fail the response) | 400 (`email` field error), 403 `DEMO_READ_ONLY` for the demo account, 429 |

### Transactions
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/transactions` | `from, to, type?, categoryId?, q?, limit, cursor` | `{data:[tx], meta:{nextCursor}}` |
| POST | `/transactions` | `{type, amountPaise, date, title, categoryId?, merchant?, method?, note?, business?, items?[]}` | 201 `{data:tx}` (source = MANUAL) |
| GET | `/transactions/:id` | — | `{data: tx + items}` |
| PATCH | `/transactions/:id` | any editable field; `business`: `true` work, `false` personal, `null` follow the category (F16) | `{data:tx}` |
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
| POST | `/bills` | `{title, amountPaise, dueDate, repeat?: NONE\|MONTHLY\|YEARLY, subscription?, categoryId?, method?, note?}` | 201 `{data:bill}`; 400 if a subscription doesn't repeat |
| PATCH | `/bills/:id` | any of the above, `stopped?` | `{data:bill}`; `stopped` turns a subscription off or on (400 for other bills), and on again skips renewals missed while off |
| DELETE | `/bills/:id` | — | 204 (an expense already created by paying is kept) |
| POST | `/bills/:id/pay` | — | `{data:bill}`: creates the EXPENSE; MONTHLY and YEARLY roll `dueDate`; 409 `ALREADY_PAID` for a paid one-off bill, `BILL_STOPPED` for a subscription that's off |
| POST | `/bills/:id/unpay` | — | `{data:bill}`: deletes that expense and restores `dueDate`; 409 `NOT_PAID` if there is nothing to undo |

A loan's EMI (F32) is a bill with `loanId` set. Paying or undoing it moves the loan too, the last EMI leaves it `settled`, and PATCH or DELETE on it is 409 `LOAN_BILL`: delete the loan instead.

### Loans (F32)
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/loans` | — | `{data:[loan]}`, oldest first, each with its `bill` (the next EMI) |
| POST | `/loans` | `{name, kind: LAPTOP\|PHONE\|BIKE\|DEGREE\|HOME\|OTHER, amountPaise, rateBp, months, paid?, emiPaise?, dueDate}` | 201 `{data:loan}` and its monthly bill. ₹1,000 to ₹2 crore, 0–50%, 1–360 months, `paid` less than the months. `emiPaise` (the bank's own) must be within 5% of what the numbers give; `months` comes back as the real number of EMIs. EMIs already `paid` create no expenses |
| DELETE | `/loans/:id` | — | 204; its bill goes too, expenses from paid EMIs are kept |

Paying an EMI is `POST /bills/:id/pay` with the loan's `bill.id`.

### Trades (F10)
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/trades` | — | `{data:{holdings, trades, totals}}`. `holdings` (biggest value first, sold-out ones too): `{id, name, kind, heldMilli, investedPaise, pricePaise, pricedAt, valuePaise, bookedPaise}`. `trades` (newest first): `{id, holdingId, name, kind, side, quantityMilli, pricePaise, chargesPaise, amountPaise, bookedPaise, date}`, `bookedPaise` null on a buy. `totals`: `{valuePaise, investedPaise, bookedPaise, bookedFyPaise, fy}` |
| POST | `/trades` | `{holdingId` or `name, kind?: STOCK\|FUND\|ETF\|GOLD\|OTHER, side: BUY\|SELL, quantityMilli, pricePaise, chargesPaise?, date}` | 201 `{data:trade}`. A `name` you already have (any capitals) adds to that holding. Up to ₹2 crore and 10 lakh units a trade, not in the future. 400 on `quantityMilli` when it sells more than was held on that day |
| PATCH | `/trades/holdings/:id` | `{pricePaise}` | `{data:holding}`: today's price of one unit |
| DELETE | `/trades/:id` | — | 204; the last trade takes its holding along. 409 `TRADE_IN_USE` for a buy whose units were sold later |

Quantities are thousandths of a unit (12.345 units = 12345).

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

### Income targets (F34)
| Method | Path | Request / Query | Response |
|---|---|---|---|
| GET | `/income-targets` | `from`, `to` = `YYYY-MM` (same defaults and limits as `/budgets`) | `{data:[{month, keepPaise\|null, source:'set'\|'carried'\|'none', oneOff}]}`, oldest first |
| PUT | `/income-targets/:month` | `{keepPaise (100–1,000,000,000), oneOff}` | `{data:entry}` |
| DELETE | `/income-targets/:month` | — | 204; the month inherits again |

Same rules as budgets: keyed by the logged-in user and month; the demo account gets 403 `DEMO_READ_ONLY` on PUT and DELETE.

### Invoices (F20)
An invoice is `{id, clientId, number:'2026-27/001', status:'SENT'|'PAID'|'CANCELLED', issuedAt, dueAt, cancelledAt, paidAt, fromName, clientName, upiId, mood, lines:[{date, feePaise, tdsPaise}], feePaise, tdsPaise, payPaise}`. The PDF is made in the browser; the server never sees it.

| Method | Path | Body / query | Response |
|---|---|---|---|
| GET | `/invoices` | `clientId?, limit, cursor` | `{data:[invoice], meta:{nextCursor}}`, newest first |
| POST | `/invoices` | `{clientId, sessionIds (1–20, no repeats), dueDays: 7 \| 15 \| 30, mood}` | 201 `{data:invoice}`; 400 `NO_UPI`, 400 `NOTHING_TO_PAY`; 409 `SESSION_NOT_BILLABLE` (paid, another client's or already on an invoice); 404 client |
| POST | `/invoices/:id/paid` | — | `{data:invoice}`; every session on it becomes PAID with its income; 409 `INVOICE_CANCELLED` |
| DELETE | `/invoices/:id/paid` | — | `{data:invoice}`; every session goes back to UNPAID and its income is removed |
| POST | `/invoices/:id/cancel` | — | `{data:invoice}`; frees its sessions, for good; 409 `INVOICE_PAID` |

While a session is on an invoice, changing its client, date, fee or TDS, cancelling it or deleting it gives 409 `ON_INVOICE`. A client with invoices can't be deleted: 409 `HAS_INVOICES`.

### Planned buys (F35)
| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/planned-buys` | — | `{data:{items:[{id, name, pricePaise, buyBy, categoryId, boughtAt, paidPaise, savedPaise, savedBeforePaise, tickedPaise\|null, plannedPaise, monthsLeft, status:'saving'\|'ready'\|'late'\|'bought'}], totals:{setAsidePaise, coveredPaise}}}`: open items and items bought this IST month, soonest buy-by first. The Budget card adds `setAsidePaise − coveredPaise` to committed |
| POST | `/planned-buys` | `{name (1–60), pricePaise (100–1,000,000,000), buyBy (YYYY-MM, this month to +60), categoryId?}` | 201 `{data:item}`; 409 `TOO_MANY` past 20 open items |
| PATCH | `/planned-buys/:id` | any of the above | `{data:item}`; 409 `ALREADY_BOUGHT` |
| DELETE | `/planned-buys/:id` | — | 204; its set-asides go too, a recorded expense stays |
| PUT | `/planned-buys/:id/set-aside` | `{amountPaise}` (at most what's left before this month) | `{data:item}` (this IST month, upsert) |
| DELETE | `/planned-buys/:id/set-aside` | — | `{data:item}`; 404 `NOT_SET_ASIDE` |
| POST | `/planned-buys/:id/bought` | `{paidPaise}` | `{data:item}`; records one EXPENSE; 409 `ALREADY_BOUGHT` |
| DELETE | `/planned-buys/:id/bought` | — | `{data:item}`; removes that expense; 409 `NOT_BOUGHT` |

Another user's item returns 404; the demo account gets 403 `DEMO_READ_ONLY` on every write.

### Categories
| Method | Path | Notes |
|---|---|---|
| GET / POST | `/categories` | `{name, kind, business?, color?, icon?, rules?[]}` |
| PATCH / DELETE | `/categories/:id` | Delete → its transactions become uncategorized (needs `?confirm=true`) |

### Dashboard
| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/dashboard/summary` | `from, to` (both or neither; default = current IST month) | `{from, to, clients, consultations, earnedPaise, spentPaise, savedPaise, previous:{…same}, change:{clients, earned, spent, saved}}`. `clients` = distinct clients; cancelled sessions are excluded; `change` is % vs the equally long previous period, or `null` |
| GET | `/dashboard/trend` | `months=12` (1–24) | `[{month:"2026-12", clients, consultations, earnedPaise, spentPaise}]`, oldest first |
| GET | `/dashboard/latest-purchase` | — | Latest EXPENSE transaction with `category` and `items[]`, or `null` |
| GET | `/dashboard/recent-purchases` | `limit=10` (1–50) | Latest EXPENSE transactions with `category`, `items[]` and `spark`: 30 daily totals (paise) for that category, oldest first; `null` if uncategorised |
| GET | `/dashboard/categories` | `from, to` (as summary), `limit=5` (1–10) | `[{categoryId, name, spentPaise}]`: EXPENSE totals per category, largest first; uncategorised spend is `{categoryId:null, name:"Uncategorized"}` |
| GET | `/dashboard/work` | `from, to` (as summary) | `{earnedPaise, workPaise, personalPaise, profitPaise, savedPaise, items:[{categoryId, name, business, spentPaise}]}` (F16): `earnedPaise` is work income only, `profitPaise` = that − work costs, `savedPaise` = all income − all spending; one item per category and side, largest first |
| GET | `/dashboard/tds` | `from, to` (both required) | `{totalPaise, clients:[{clientId, name, tdsPaise}]}`: TDS on PAID sessions dated in `[from, to)`, per client, largest first (PRD F13; the Overview sends the current FY) |
| GET | `/dashboard/target` | `keepPaise` (optional, 100–1,000,000,000: previews an unsaved target) | Always this IST month: `{month, keepPaise\|null, source:'set'\|'carried'\|'none'\|'preview', billedPaise, receivedPaise, owedPaise, avgFeePaise\|null, neededPaise\|null, ratePct\|null, estTaxPaise\|null, keptSoFarPaise\|null, sessionsMore\|null, pace:{expectedPaise, daysElapsed, daysInMonth, onPace}\|null, estimate:'no_target'\|'over_limit'\|'ok', ratesFy}`. Billed = PAID + UNPAID fees; received/owed are after TDS; average fee over 90 days; cancelled never counted. Tax estimate from `src/lib/tax.js` (PRD F34) |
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
  participant B as Browser (@clerk/react)
  participant C as Clerk
  participant V as Vercel (/api rewrite)
  participant A as API (@clerk/express)
  participant D as PostgreSQL
  B->>C: Sign in / Sign up (email, password, Google)
  C-->>B: Short-lived session JWT
  B->>V: GET /api/auth/me (Authorization: Bearer <jwt>)
  V->>A: forward
  A->>A: clerkMiddleware() verifies JWT & authorizedParties
  A->>A: protect: getAuth(req).userId → resolveClerkUser
  alt First sign-in
    A->>C: clerkClient.users.getUser(clerkUserId)
    C-->>A: Verified primary email + name
    A->>D: Link existing User by verified email OR create User + default categories
  else Existing user
    A->>D: Find User by clerkUserId
  end
  A-->>B: 200 {data:{user}}
```

## 4. Rate limits
| Scope | Limit |
|---|---|
| `/auth/demo`, `DELETE /account` | 10 per minute per IP |
| `/ingest/text`, `/ingest/receipt` (AI) | `AI_DAILY_LIMIT` per user per day (default 30) |
| `/ingest/sms` | 120 per hour per token |
| Everything else | 300 per 15 min per user (Clerk or demo) or IP |

## 5. External APIs
| Service | Used by | Notes |
|---|---|---|
| Claude (Anthropic) | `ingest/text`, `ingest/receipt`, unclear SMS and statement lines | Structured JSON output, checked with zod. Model set by `AI_MODEL` (a small, low-cost model by default). Timeout 20 s → `AI_UNAVAILABLE`; the item stays available for manual entry |

## 6. Environment variables
`PORT`, `NODE_ENV`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_JWT_KEY`, `FRONTEND_URL`, `TRUST_PROXY`, `SENTRY_DSN`, `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT`, `SBI_SENDER_IDS`. Values never go in git. See `.env.example`.
