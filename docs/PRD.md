# PRD: Personal Finance Dashboard (expense-tracker)

> Status: **Draft v1, waiting for approval.** DESIGN, ARCHITECTURE, DATABASE, API and AGENTS docs follow after this is approved.

## 1. Problem

I work as a consultant and get paid per client. My money is spread across SBI (UPI and card), cash, and a trading account. Right now I can't easily answer:

- How much did I earn today, this week or this month, and from how many clients?
- How much of that did I spend, and on what?
- What did I actually buy recently?
- Am I up or down on trading?

Typing every transaction by hand doesn't last, so the app has to **pull data in automatically** (SBI SMS alerts, statements, receipt photos) and let AI do the sorting.

## 2. Users and roles

| Role | Who | Notes |
|---|---|---|
| **Owner (MVP)** | Me | One account, all features |
| **User (Later)** | Other freelancers and consultants who sign up | Same features. Each person sees **only their own data** |
| Admin | None | Not needed. ASSUMPTION: no admin panel in year one |

## 3. As built (verified from code, Dec 2026)

| Area | What exists | Where |
|---|---|---|
| Auth | Register and log in with email + password, bcrypt hashing, JWT valid for 1 day | `backend/controllers/authController.js`, `backend/src/middleware/auth.js` |
| Expenses | Create, list, update and delete, each user sees only their own; summary by category | `backend/controllers/expenseController.js`, `backend/routes/expenseRoutes.js` |
| Data model | `User`, `Expense` (title, amount, category, date) | `backend/prisma/schema.prisma` |
| Frontend | Welcome, Login, Register, Dashboard, Edit Profile modal | `frontend/src/components/*` |
| Dashboard data | **Hard-coded mock items** (not from the API) | `frontend/src/components/Dashboard.jsx:18` |
| Local run | Docker Compose: Mongo replica set, backend on :4000, frontend on :5173 | `docker-compose.yml` |

**Gaps:** there is no income or clients, no trading, no item-level purchases, no data import, no AI, the profile update route is missing (`PUT /auth/profile` is called but doesn't exist), the dashboard isn't connected to the API, and there are no tests. On security: there's a fallback JWT secret, CORS is open to all sites, and nothing checks input or rate-limits requests.

## 4. Main user journeys

```mermaid
flowchart LR
  A[Sign up / log in] --> B[Dashboard]
  S[SBI SMS on Android] -->|auto-forward| I[Import inbox]
  U[Upload SBI statement] --> I
  R[Snap receipt] --> I
  Q[Type: spent 250 lunch] --> I
  I -->|AI suggests category| C{Looks right?}
  C -->|Confirm / edit| T[(Transactions)]
  C -->|Duplicate| X[Skip]
  T --> B
  B --> D[Drill into clients / purchases / trading]
```

1. **Daily check:** open the dashboard → see today's earnings, spending and the latest purchase.
2. **Log a consultation:** add a client and session → amount paid → it shows in the earnings chart.
3. **Auto-capture spending:** an SBI debit SMS arrives → it's forwarded to the app → AI turns it into a transaction → it waits in the **Import inbox** until I confirm it.
4. **Monthly catch-up:** upload the SBI statement → AI sorts every line → I check the ones it wasn't sure about → anything already imported is skipped.
5. **What did I buy:** photograph a receipt → AI pulls out each item and price → they appear under "Recent purchases".

## 5. User stories (MVP)

- As the owner, I record **income from a client consultation** (client, date, amount, paid/unpaid) so I can track what I earn.
- As the owner, I record **expenses** with a category, and see **% of today's earnings spent**.
- As the owner, I see a **dashboard** with profile, 4 headline stats, a clients-vs-earnings chart, my latest purchase and recent purchases.
- As the owner, I **type a sentence** ("paid 1200 rent", "got 3000 from Ravi for consult") and AI fills in the transaction for me to confirm.
- As the owner, I **upload a receipt photo** and get the items saved.
- As the owner, I **upload an SBI statement** (CSV/XLS/PDF) and get its transactions imported without duplicates.
- As the owner, my **SBI SMS alerts** are imported automatically from my Android phone.
- As any user, my data is private to me, and I can **export or delete** it.

## 6. Requirements

### Functional
| # | Requirement | MVP |
|---|---|---|
| F1 | Auth: register, log in, log out, edit profile with avatar | ✅ |
| F2 | Transactions: income / expense / transfer, amount in **₹ (stored in paise)**, category, date, note, source | ✅ |
| F3 | Clients and consultations: name, session date, fee, paid status | ✅ |
| F4 | Categories: defaults (Food, Rent, Travel, Bills, Shopping, Health, Investment…) plus your own | ✅ |
| F5 | Dashboard (layout in §7) with a date-range filter: today / week / month / custom | ✅ |
| F6 | AI quick-add from text, always confirmed by me before saving | ✅ |
| F7 | Receipt photo → list of items | ✅ |
| F8 | SBI statement upload → transactions, with duplicates removed | ✅ |
| F9 | SBI SMS auto-import through an Android forwarder → Import inbox | ✅ (after F8) |
| F10 | Trading: import a broker statement (P/L per trade, realized only) | Later |
| F11 | Budgets and alerts ("food is over budget") | Later |
| F12 | Data export as CSV, and account deletion | ✅ (before public launch) |

### Non-functional
- **Privacy:** every query is filtered by the logged-in user. No bank login or credentials are ever stored. Uploaded files are deleted once they've been processed.
- **Security:** a strong JWT secret, CORS limited to the frontend's address, input checked on every route, rate limits on login and AI routes, HTTPS only.
- **Reliability:** every import step can be re-run safely (each transaction gets a fingerprint for duplicate checks). AI never saves anything without my confirmation.
- **Cost:** AI is used only for importing and parsing, never on page load. Target: under ₹500 a month for personal use.
- **Performance:** the dashboard loads in under 1.5 s on 4G with about 5,000 transactions.
- **Mobile first:** usable on an Android phone browser, since most capture happens there.

## 7. Screens

| Screen | Contents (based on the "Channel Analytics" reference image) |
|---|---|
| **Dashboard** | **Hero card:** photo and name, plus 4 stats: *Clients this month · Earned · Spent · Saved*. **Top right:** line chart of *clients consulted* vs *₹ received* per month. **Middle right:** *Latest purchase* card (item, amount, category, small trend). **Bottom:** *Recent purchases* table (item, category, date, amount, sparkline per category) |
| Transactions | Filterable list with add, edit and delete |
| Clients | Client list → sessions and earnings for each |
| Import inbox | Items waiting for review from SMS, statements and receipts, with a confidence badge; confirm, edit or skip |
| Add (quick) | Text box + receipt upload + manual form |
| Settings | Profile, categories, SMS forwarding setup and token, export, delete account |
| Auth | Welcome, Login, Register (already exist) |

**States every screen needs:** loading (skeletons), empty (first-run hint), error (retry), and offline (shows the last loaded data, read-only).

## 8. Data (summary; details in DATABASE.md)

User · Client · Consultation · Transaction · Category · PurchaseItem · ImportJob · ImportItem.
**Sensitive:** amounts, merchant names, last 4 digits of the account number (from SMS), receipt images. The full account number, OTPs and balances are **never** stored.

## 9. Integrations

| Integration | How | Notes |
|---|---|---|
| **SBI SMS** | Android forwarding app (e.g. an open-source SMS forwarder, or MacroDroid/Tasker) filtered to SBI sender IDs → `POST /ingest/sms` with a personal ingest token | DECISION NEEDED: which forwarder app. Building our own Android app is "Later" (Google Play restricts SMS-reading permissions) |
| **SBI statement** | Upload from YONO or net banking export | ASSUMPTION: CSV/XLS first; password-protected PDF later |
| **Claude API** | Text → transaction; receipt image → items; categorizing unclear statement lines | Structured JSON output. Low-cost model by default |
| Account Aggregator (RBI AA) | Not used | Needs a regulated partner; out of scope |
| Broker (Zerodha etc.) | Statement upload | Later. Tracking only, no trading or advice |

## 10. MVP vs later

**MVP (resume-ready):** F1–F9 and F12, security fixes, the dashboard on real data, deployed (Vercel + Render + MongoDB Atlas), basic tests.
**Later:** trading, budgets and alerts, a native Android app, Account Aggregator, multiple currencies, shared or family accounts.
**Out of scope:** making payments, giving investment advice, storing bank logins.

## 11. Success criteria

- I use it daily for 30 days, and at least 80% of my spending arrives through SMS or statements without me typing it.
- AI picks the right category at least 85% of the time (measured on my confirms vs. edits).
- Zero cross-user data leaks (an automated test checks it).
- Live public URL, a README with architecture diagrams, and a demo account with seed data for recruiters.

## 12. Open items

- **DECISION NEEDED:** which Android SMS forwarder (tested on your phone) or a small custom app later.
- **DECISION NEEDED:** stay on MongoDB, or move to PostgreSQL? Money and reporting data fits Postgres well, but Mongo already works here. Default: **stay on Mongo** for MVP.
- **DECISION NEEDED:** should the public demo let real users sign up, or only use a read-only demo account at first?
- **ASSUMPTION:** single currency (INR); timezone Asia/Kolkata.
- **ASSUMPTION:** a "consultation" is billed per session (not hourly or retainer).
