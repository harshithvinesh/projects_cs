# DATABASE: Personal Finance Dashboard

Engine: **MongoDB** (Atlas in production, a Docker replica set locally), accessed only through **Prisma 6** (`backend/prisma/schema.prisma`).

## As built
| Model | Fields | Notes |
|---|---|---|
| `User` | id (uuid → `_id`), username, email (unique), name?, avatar?, password (bcrypt), createdAt | `backend/prisma/schema.prisma` |
| `Expense` | id, title, amount **Float**, category String, date, userId → User (cascade delete), createdAt | No indexes besides `_id`. Category is free text |

Queries used today (`backend/controllers/expenseController.js`): `findMany({userId})`, `findFirst({id, userId})`, `groupBy(category) where userId`, `aggregate(sum amount) where userId`.

**Gaps:** money stored as a Float (rounding errors), no index on `userId`/`date`, no income or clients, categories are free text, there's no `updatedAt`, and `seed.js` was empty.

## 1. Rules
- **Money = `Int` paise** (₹12.50 → `1250`). Never a Float. Formatting to ₹ happens only in the UI. (A 32-bit Int allows up to about ₹2.1 crore per transaction, which is enough.)
- **Dates** are stored in UTC. "Day", "week" and "month" are worked out in **Asia/Kolkata**.
- **Ownership:** every model except `User` has `userId`, and **every query filters by it**.
- **Deleting:** deleting a user cascades to everything they own. A transaction is hard-deleted, and any `PurchaseItem` rows it has are deleted with it.
- **Never stored:** full account or card numbers, OTPs, balances, bank passwords, raw uploaded files.

- **No unique index on optional fields.** In MongoDB, a unique index on an optional field fails as soon as two documents leave it empty. So `User.ingestTokenHash`, `Consultation.transactionId` and `ImportItem.transactionId` are plain (indexed) fields, and the 1-to-1 links are enforced in the service code.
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
```

## 3. Models

### User
| Field | Type | Notes |
|---|---|---|
| id | String `_id` (uuid) | Unchanged |
| email | String, unique | Stored in lowercase |
| username, name?, avatarUrl? | String | |
| passwordHash | String | bcrypt cost 12 (renamed from `password`) |
| ingestTokenHash? | String, unique | sha256 of the SMS ingest token |
| timezone | String, default `Asia/Kolkata` | |
| createdAt, updatedAt | DateTime | |

### Client
| Field | Type | Notes |
|---|---|---|
| id, userId | String | |
| name | String | Unique per user: `@@unique([userId, name])` |
| phone?, note? | String | Optional; treat as personal data |
| createdAt, updatedAt | DateTime | |

### Consultation
| Field | Type | Notes |
|---|---|---|
| id, userId, clientId | String | |
| date | DateTime | |
| feePaise | Int | Agreed fee |
| status | enum `UNPAID · PAID · CANCELLED` | |
| transactionId? | String, unique | Linked to the income transaction once it's paid |
| note? | String | |

### Category
| Field | Type | Notes |
|---|---|---|
| id, userId | String | Defaults are created at sign-up |
| name | String | `@@unique([userId, name])` |
| kind | enum `INCOME · EXPENSE` | |
| color?, icon? | String | Lucide icon name |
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
MongoDB has no SQL migrations. Prisma uses `prisma db push` to sync indexes. The plan:
1. Add the new models next to `Expense`.
2. Run a one-off script, `prisma/migrate-expenses.js`: each `Expense` → `Transaction{type: EXPENSE, amountPaise: round(amount*100), source: MANUAL}` + a matching Category. Safe to re-run thanks to the fingerprint.
3. Remove `Expense` once the frontend is switched over.

**Seed (`prisma/seed.js`):** a demo user, 8 default categories, 5 clients, 6 months of **made-up** consultations and transactions, so the deployed demo looks alive. Never real data.

## 7. Sensitive data
| Data | Handling |
|---|---|
| Password | bcrypt hash only |
| Ingest token | sha256 hash only; shown to the user once |
| Amounts, merchants, client names | Owner only; included in the export; deleted with the account |
| SMS text | Masked (all digit runs except the amount) and kept 30 days at most |
| Receipt images | Processed in memory, never saved |
| Atlas | Encryption at rest (Atlas default); TLS in transit |
