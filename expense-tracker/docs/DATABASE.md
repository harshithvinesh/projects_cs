# DATABASE: Personal Finance Dashboard

Engine: **PostgreSQL 16** (Neon or Supabase in production, the `postgres:16-alpine` Docker image locally), accessed only through **Prisma 6** (`backend/prisma/schema.prisma`). Switched from MongoDB in Dec 2026 for foreign keys, real unique constraints, CHECK rules and SQL reporting.

## As built (Dec 2026)
- 9 tables: `User`, `Expense` (legacy), `Client`, `Consultation`, `Category`, `Transaction`, `PurchaseItem`, `ImportJob`, `ImportItem`. Ids are uuid strings.
- **15 foreign keys.** Everything a user owns is `ON DELETE CASCADE` from `User`. A session's income (`Consultation.transactionId`) and an import's result (`ImportItem.transactionId`) are optional one-to-one links (`UNIQUE`, `ON DELETE SET NULL`).
- **CHECK rules:** `Transaction.amountPaise > 0`, `Consultation.feePaise > 0`, `0 <= Consultation.tdsPaise <= feePaise`, `Client.tdsRateBp` 0–5000, `PurchaseItem.quantity >= 1`, `PurchaseItem.unitPricePaise >= 0` (added by hand to the first migration).
- All timestamps are `timestamptz`. `ImportJob.counts` and `ImportItem.parsed` are `jsonb`, checked with zod in code.
- Migrations live in `backend/prisma/migrations/`; tests run against a separate `expense_tracker_test` database (`backend/tests/database.test.js` checks the rules above).

**Gaps:** no `Bill` / `Task` tables yet (F18, F19); the legacy `Expense` table is still there.

## 1. Rules
- **Money = `Int` paise** (₹12.50 → `1250`). Never a Float. Formatting to ₹ happens only in the UI. (A 32-bit Int allows up to about ₹2.1 crore per transaction, which is enough.)
- **Dates** are stored in UTC. "Day", "week" and "month" are worked out in **Asia/Kolkata**.
- **Ownership:** every model except `User` has `userId`, and **every query filters by it**.
- **Deleting:** deleting a user cascades to everything they own. A transaction is hard-deleted, and any `PurchaseItem` rows it has are deleted with it.
- **Never stored:** full account or card numbers, OTPs, balances, bank passwords, raw uploaded files.

- **Optional one-to-one links are real constraints:** `User.ingestTokenHash`, `Consultation.transactionId` and `ImportItem.transactionId` are `UNIQUE` (PostgreSQL allows any number of empty ones).
- **Fingerprints by source:** imports hash `date | amount | direction | refNo-or-merchant`; manual entries use `manual:<uuid>` (two identical lunches are allowed); migrated expenses use `expense:<legacyId>`.

## 2. Entity relationships

```mermaid
erDiagram
  User ||--o{ Client : has
  User ||--o{ Category : has
  User ||--o{ Transaction : owns
  User ||--o{ ImportJob : runs
  Client ||--o{ Consultation : books
  Consultation |o--o| Transaction : "paid by"
  Category ||--o{ Transaction : labels
  Transaction ||--o{ PurchaseItem : contains
  ImportJob ||--o{ ImportItem : produces
  ImportItem |o--o| Transaction : "becomes"
  User ||--o{ Bill : pays
  Bill |o--o| Transaction : "last paid by"
  User ||--o{ Loan : owes
  Loan ||--|| Bill : "next EMI"
  User ||--o{ Holding : "invests in"
  Holding ||--o{ Trade : "bought and sold"
  User ||--o{ Task : "to do"
  Client |o--o{ Task : "about"
  User ||--o{ Budget : sets
  User ||--o{ IncomeTarget : aims
  User ||--o{ PlannedBuy : plans
  PlannedBuy ||--o{ SetAside : "saved by"
  User ||--o{ Invoice : sends
  Client ||--o{ Invoice : gets
  Invoice |o--o{ Consultation : bills
```

## 3. Models

### User
| Field | Type | Notes |
|---|---|---|
| id | String (uuid) | Unchanged |
| email | String, unique | Stored in lowercase |
| username, name? | String | Editable on the Profile page |
| avatar? | String | A small `data:image/…` URL (≤ 200 KB, 256×256), or null |
| passwordHash? | String | Legacy / demo column (`password`); kept nullable during Clerk rollout |
| googleId? | String, unique | Legacy Google `sub` id; kept nullable during Clerk rollout |
| clerkUserId? | String, unique | Clerk's stable `user_...` id, linked on first Clerk sign-in by verified email |
| ingestTokenHash? | String, unique | sha256 of the SMS ingest token |
| timezone | String, default `Asia/Kolkata` | |
| dashboardLayout? | Json | The Overview layout `{v, desktop, phone}` chosen in edit mode; null = the default layout for the account's roles. Removed with the account |
| mood | enum `Mood`: `RAINY · SUNNY · SPRING · AUTUMN · WINTER · NIGHT · CLASSIC`, default `CLASSIC` | F30 mood theme |
| effects | Boolean, default true | Weather effects on or off |
| moodChosenAt? | DateTime (timestamptz) | Set whenever a mood is saved (Skip saves Classic). Null = never asked, so the app shows the one-time prompt |
| roles | enum `Role`[]: `STUDENT · FREELANCER · SALARIED · INVESTOR`, default empty | F31, several allowed; empty = show everything. Accounts from before roles were set to `FREELANCER` |
| rolesChosenAt? | DateTime (timestamptz) | Set whenever roles are saved (Skip saves none). Null = never asked |
| clientsOn? | Boolean | The Clients switch in Settings; null = follow the roles |
| upiId? | String | Where invoices ask clients to pay (F20); treat as personal data |
| createdAt, updatedAt | DateTime | |

### Client
| Field | Type | Notes |
|---|---|---|
| id, userId | String | |
| name | String | Unique per user: `@@unique([userId, name])` |
| phone?, note? | String | Optional; treat as personal data |
| tdsRateBp | Int, default 1000 | TDS the client deducts, in basis points (1000 = 10%, 194J; 0 for individuals). Only fills TDS on new sessions |
| createdAt, updatedAt | DateTime | |

### Consultation
| Field | Type | Notes |
|---|---|---|
| id, userId, clientId | String | |
| date | DateTime | |
| feePaise | Int | Agreed fee |
| tdsPaise | Int, default 0 | TDS the client deducted. What you received is always `feePaise − tdsPaise` (not stored), and that is the linked income transaction's amount |
| status | enum `UNPAID · PAID · CANCELLED` | |
| transactionId? | String, unique | Linked to the income transaction once it's paid |
| invoiceId? | String | The invoice it was billed on (F20); cleared when that invoice is cancelled |
| note? | String | |

### Category
| Field | Type | Notes |
|---|---|---|
| id, userId | String | Defaults are created at sign-up |
| name | String | `@@unique([userId, name])` |
| kind | enum `INCOME · EXPENSE` | |
| color?, icon? | String | Lucide icon name |
| business | Boolean, default false | F16: work or personal, for its transactions without a side of their own |
| rules | String[] | Merchant keywords, e.g. `["SWIGGY","ZOMATO"]` |

### Transaction (replaces `Expense`)
| Field | Type | Notes |
|---|---|---|
| id, userId | String | |
| type | enum `INCOME · EXPENSE · TRANSFER` | |
| amountPaise | Int | Always positive; `type` gives the direction |
| date | DateTime | When the money moved |
| title | String | e.g. "Swiggy order", "Consultation – Ravi" |
| merchant? | String | Cleaned name |
| categoryId? | String | Can be empty while it waits for review |
| method? | enum `UPI · CARD · CASH · NETBANKING · OTHER` | |
| accountLast4? | String(4) | From the SMS or statement |
| source | enum `MANUAL · AI_TEXT · RECEIPT · STATEMENT · SMS` | |
| refNo? | String | UPI or bank reference |
| business | Boolean? | F16: work (true) or personal (false); null = its category's side. Without a category too, income is work and spending personal (`lib/work.js`, on both sides). Paying a repeating bill copies it from the last payment |
| fingerprint | String | `@@unique([userId, fingerprint])` stops duplicates |
| note? | String | |
| createdAt, updatedAt | DateTime | |

### PurchaseItem
| Field | Type | Notes |
|---|---|---|
| id, userId, transactionId | String | |
| name | String | "Batting gloves" |
| quantity | Int, default 1 | |
| unitPricePaise | Int | |
| categoryId? | String | Can differ from the parent transaction |

### ImportJob
| Field | Type | Notes |
|---|---|---|
| id, userId | String | |
| source | enum `SMS · STATEMENT · RECEIPT · AI_TEXT` | |
| status | enum `PROCESSING · DONE · FAILED` | |
| fileName? | String | Name only; the file itself is never stored |
| counts | `{ total, queued, duplicate, failed }` (composite type) | |
| error? | String | Safe message only |
| createdAt | DateTime | |

### ImportItem
| Field | Type | Notes |
|---|---|---|
| id, userId, jobId | String | |
| status | enum `PENDING · CONFIRMED · SKIPPED · DUPLICATE` | |
| parsed | composite type: `{type, amountPaise, date, merchant, method, accountLast4, refNo, items[]}` | What the parser or AI extracted |
| suggestedCategoryId? | String | |
| confidence | Float 0–1 | Below 0.8 means it needs review |
| rawMasked? | String | SMS text with digits masked; **deleted after 30 days** |
| fingerprint | String | Same formula as Transaction |
| transactionId? | String | Set once confirmed |
| createdAt | DateTime | |

### Bill (F18 "You pay")
A payment you make on a date, once or every month or year (rent, recharge). F33 subscriptions are bills with `subscription` set.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| title | String (1–80) | "Rent", "Phone recharge" |
| amountPaise | Int > 0 | CHECK in the database |
| dueDate | timestamptz | The **next unpaid** due date |
| repeat | enum `NONE` · `MONTHLY` · `YEARLY` | Repeating bills roll forward when paid |
| subscription | Boolean, default false | Also a tap on the Subscriptions card; must repeat |
| stoppedAt | timestamptz? | Turned off since then (subscriptions only): not due, can't be paid |
| categoryId | uuid? → Category | SET NULL; defaults to "Bills" |
| method | PaymentMethod? | How it is usually paid |
| lastPaidAt | timestamptz? | When the switch was last turned on |
| lastPaidDue | timestamptz? | The due date that payment covered (used to undo) |
| lastTransactionId | uuid? unique → Transaction | The EXPENSE created by paying; SET NULL if deleted |
| note, createdAt, updatedAt | | |

**Paying** creates an EXPENSE transaction (fingerprint `bill:<id>:<due yyyy-mm-dd IST>`, so paying the same due twice is impossible), stores it in `lastTransactionId`, and either rolls `dueDate` forward one month (MONTHLY) or year (YEARLY), or leaves it (NONE, now paid). **Undo** deletes that transaction and puts `dueDate` back. **Starting a stopped subscription** moves a past `dueDate` to the first renewal from today on. Index: `(userId, dueDate)`.

### Loan (F32)
A loan being paid off in EMIs. It owns one monthly Bill, the next EMI, so *You pay*, the budget and the late-bill weather need nothing extra.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| billId | uuid unique → Bill | Cascade: deleting the loan deletes its bill |
| name | varchar(40) | The bill is called "<name> EMI" |
| kind | enum `LAPTOP · PHONE · BIKE · DEGREE · HOME · OTHER` | Which drawing |
| amountPaise, emiPaise | Int > 0 | CHECK in the database |
| rateBp | Int ≥ 0 | Interest a year: 1050 = 10.5% |
| months | Int | How many EMIs in all |
| paid | Int | EMIs paid; CHECK 0 to `months` |
| createdAt, updatedAt | | |

Interest and what's left are never stored: `schedule()` in `backend/src/lib/loan.js` (and its copy in `frontend/src/lib/loan.js`) works them out, with interest on the balance each month, rounded to the paisa, and the last EMI settling the rest. **Paying** the bill adds 1 to `paid` and gives the bill the next EMI's amount; the last one sets its `repeat` to NONE, which makes it settled. **Undo** reverses both. Deleting the expense by hand doesn't change `paid`. Index: `(userId, createdAt)`.

### Holding and Trade (F10)
**Holding**: `userId`, `name` (≤60, unique per user), `kind` (`STOCK · FUND · ETF · GOLD · OTHER`), `pricePaise?` and `pricedAt?`: one unit's price as typed by the owner. A trade dated after `pricedAt` gives the price instead.
**Trade**: `userId`, `holdingId`, `side` (`BUY · SELL`), `quantityMilli` (thousandths of a unit), `pricePaise` (one unit), `chargesPaise`, `date`. CHECK: quantity and price above 0, charges 0 or more.

- What is held, its cost and the booked profit are worked out on read, first in, first out by IST day, buys before sales on one day (`backend/src/lib/trades.js`); nothing derived is stored. Buying charges add to the cost, selling charges come off the profit.
- Writes lock the user's row, so two sales can't both take the last units.
- Trades never create Transactions. Both tables go with the account (cascade).

### Task (F19 "To do")
Deliberately small: no statuses, tags or boards.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| title | String (1–120) | |
| clientId | uuid? → Client | SET NULL if the client is deleted |
| dueDate | timestamptz? | Optional |
| done, doneAt | Boolean, timestamptz? | `doneAt` set when ticked |
| createdAt, updatedAt | | |

Index: `(userId, done, dueDate)`.

### Budget (monthly budget, part of F11)
One row per IST month the owner set. A month without a row uses the latest earlier row that isn't one-off ("carried"); with none, there's no budget. Spec: `docs/superpowers/specs/2026-12-05-budget-weather-design.md`.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| month | varchar(7) | `YYYY-MM`, Asia/Kolkata; CHECK on the format |
| amountPaise | Int | CHECK 100 to 1,000,000,000 |
| oneOff | Boolean | true = this month only; later months skip it |
| createdAt, updatedAt | | |

Unique: `(userId, month)`.

### IncomeTarget (F34)
What the owner wants to keep after tax in an IST month; carries forward exactly like Budget. Spec: `docs/superpowers/specs/2026-12-10-income-target-design.md`.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| month | varchar(7) | `YYYY-MM`, Asia/Kolkata; CHECK on the format |
| keepPaise | Int | CHECK 100 to 1,000,000,000 |
| oneOff | Boolean | true = this month only; later months skip it |
| createdAt, updatedAt | | |

Unique: `(userId, month)`.

### PlannedBuy (F35)
A bigger buy saved up for month by month. Spec: `docs/superpowers/specs/2026-12-10-planned-buys-design.md`.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| name | varchar(60) | |
| pricePaise | Int | CHECK 100 to 1,000,000,000 |
| buyBy | varchar(7) | `YYYY-MM`, Asia/Kolkata; CHECK on the format |
| categoryId | uuid? | Category of the expense when bought (SetNull) |
| boughtAt, paidPaise | timestamptz?, Int? | Set by *Bought*; paid CHECK 100 to 1,000,000,000 |
| transactionId | uuid? unique | The EXPENSE recorded when bought (fingerprint `buy:<id>`; SetNull) |
| createdAt, updatedAt | | |

Index: `(userId, boughtAt)`.

### SetAside (F35)
One confirmed set-aside for a planned buy in one IST month. Saved = the sum of an item's rows; never a transaction.

| Field | Type | Notes |
|---|---|---|
| id, userId | uuid | Owned by the user (cascade) |
| plannedBuyId | uuid | Cascade with the item |
| month | varchar(7) | `YYYY-MM`; CHECK on the format |
| amountPaise | Int | CHECK > 0 |
| createdAt | | |

Unique: `(plannedBuyId, month)`. Index: `(userId, month)`.

### Invoice (F20)
What was sent never changes: names, UPI ID, mood and lines are copies from that day. Paid isn't stored: an invoice is paid once every session on it is.

| Field | Type | Notes |
|---|---|---|
| id, userId, clientId | uuid | Cascade with the user. The API refuses to delete a client who has invoices |
| fy, seq | Int | April start year (IST) and 1, 2, 3… within it, shown as `2026-27/001`. Given out under a lock on the user's row; never reused |
| issuedAt, dueAt, cancelledAt? | timestamptz | |
| fromName, clientName, upiId | String | Copies |
| mood | enum `Mood` | The look it was made in |
| lines | Json | `[{date, feePaise, tdsPaise}]`, oldest first |

Unique: `(userId, fy, seq)`. Index: `(clientId, issuedAt)`.

### RateLimitHit (rate limits and login lock, not user data)
Fixed-window counters shared by every API copy (`src/lib/pgRateStore.js`, `src/lib/loginGuard.js`). Not tied to a user and not cascaded: keys are an IP, an anonymous user id or a keyed hash of an email, never the email itself.

| Field | Type | Notes |
|---|---|---|
| key | String | e.g. `rl:general:user:<id>`, `rl:login-fail:<hash>` |
| windowStart | timestamp | Start of the window (login lock rows use 1970-01-01) |
| hits | Int | |
| expiresAt | timestamp | Rows past this are deleted every 10 minutes by each API copy |

Primary key `(key, windowStart)`; index `(expiresAt)`.

## 4. Indexes (based on the real queries)
| Index | Serves |
|---|---|
| `Transaction (userId, date desc)` | Lists, date-range filters, dashboard totals |
| `Transaction (userId, type, date)` | Earned vs. spent per period |
| `Transaction (userId, categoryId, date)` | Category breakdown, sparklines |
| `Transaction unique (userId, fingerprint)` | Duplicate check |
| `Consultation (userId, date)` | Clients-per-month chart |
| `ImportItem (userId, status, createdAt)` | Import inbox |
| `ImportItem (createdAt)` TTL-style cleanup job | Removing `rawMasked` after 30 days (a scheduled job, since Prisma can't define TTL indexes) |
| `User unique (email)`, `unique (ingestTokenHash)` | Login, SMS ingest auth |

## 5. Dashboard queries (what each card reads)
| Card | Query |
|---|---|
| Clients this month | `consultation.count({userId, date in month, status != CANCELLED})` |
| Earned / Spent | `transaction.groupBy(type) sum amountPaise where userId, date in range` |
| Saved | Earned − Spent (worked out on the server) |
| Clients vs ₹ chart | Consultations grouped by month + INCOME sums grouped by month (last 12 months, IST) |
| Latest purchase | `transaction.findFirst({userId, type: EXPENSE}, orderBy date desc, include items)` |
| Recent purchases | `purchaseItem` joined with transaction, latest 10 + 30-day sparkline per category |

## 6. Migrations and seed
SQL migrations with Prisma Migrate (`backend/prisma/migrations/`):
- **Develop:** change `schema.prisma`, then `npm run db:migrate -- --name <what>` (creates and applies a migration). Add hand-written SQL (CHECK rules) with `--create-only` first.
- **Deploy / Docker:** `npm run db:deploy` (`prisma migrate deploy`) applies pending migrations; Docker Compose runs it before the API starts.
- **Tests:** `tests/globalSetup.js` runs `migrate deploy` on the test database; each test empties the tables with `TRUNCATE "User" CASCADE`.
- `prisma/migrate-expenses.js` still converts legacy `Expense` rows into transactions; remove `Expense` in a later migration.

**Seed (`prisma/seed.js`):** a demo user, 8 default categories, 5 clients, 6 months of **made-up** consultations and transactions, so the deployed demo looks alive. Never real data.

## 7. Sensitive data
| Data | Handling |
|---|---|
| Password | bcrypt hash only |
| Ingest token | sha256 hash only; shown to the user once |
| Amounts, merchants, client names | Owner only; included in the export; deleted with the account |
| SMS text | Masked (all digit runs except the amount) and kept 30 days at most |
| Receipt images | Processed in memory, never saved |
| Hosted Postgres (Neon / Supabase) | Encryption at rest (provider default); TLS required in the connection string (`sslmode=require`) |
