# Know Your Money

**A personal finance journal for India's consultants.** What came in from clients, what went out and where, what's due and who still owes you, on one calm screen. Amounts in ₹, months and financial years in IST.

> **Live:** https://know-your-money-iota.vercel.app · **Demo login:** `demo@example.com` / `demo-password-123` (all demo data is made up; the API may take ~30 s to wake up)

## What it does
| Live today | On the way |
|---|---|
| Overview: earned · spent · saved for this month, last month or the FY | SBI SMS auto-import into an inbox |
| Earned vs spent by month or financial year | SBI statement upload, duplicates skipped |
| "When you spend": weekday × time-of-day heatmap | TDS on every fee, ready for Form 26AS |
| Clients and sessions; marking one paid books the income | Matching payments to sessions |
| Bills with a paid switch (monthly ones roll forward), money owed to you with a WhatsApp reminder | Receipt photo → items; AI quick-add |
| A small to-do list | Invoices with a UPI QR code |
| Transactions with search and filters; hide-all-amounts; light/dark | Installable app with Android share target |
| Email + password or **Sign in with Google**; profile with photo | Export and delete account |

## Stack
- **Frontend:** React 19, Vite, React Router, TanStack Query; plain CSS design tokens ("Lab notebook" style); hand-made SVG charts and a canvas landing page.
- **Backend:** Node 20, Express 5, Prisma 6, **PostgreSQL 16**, zod validation.
- **Tests:** Vitest + Supertest against a real PostgreSQL (73 tests: auth, user isolation, money rules, bills, Google sign-in tokens, lockout).
- **Hosting:** Vercel (website) · Render (API, Singapore) · Neon/Supabase (PostgreSQL) · GitHub Actions CI.

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| V[Vercel: React app<br/>CSP + security headers]
  V -->|/api, same site| A[Render: Express API<br/>rate limits · lockout · zod]
  A --> D[(PostgreSQL<br/>FKs · CHECKs · per-user rows)]
  B -.->|Sign in with Google| G[Google Identity]
  A -.->|verify ID token with Google's keys| G
```

## Run it locally
```bash
# 1. Database (PostgreSQL 16 in Docker)
docker compose up postgres -d

# 2. API
cd backend
npm install
# backend/.env needs: DATABASE_URL, JWT_SECRET (openssl rand -hex 32); optional GOOGLE_CLIENT_ID
npx prisma migrate deploy
npm run seed            # made-up demo data: demo@example.com / demo-password-123
npm run dev             # http://localhost:4000

# 3. Website (new terminal)
cd frontend
npm install
npm run dev             # http://localhost:5173  (optional VITE_GOOGLE_CLIENT_ID in frontend/.env)
```
Or everything at once: `docker compose up` (set `JWT_SECRET` in the root `.env`).

## Tests and checks
```bash
cd backend && npm run db:test && npm test     # starts a throwaway PostgreSQL on :5433, runs all tests
cd frontend && npm run lint && npm run build
```

## Docs
[Product requirements](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Design](docs/DESIGN.md) · [Deploy & maintenance](docs/DEPLOY.md) · [Security](SECURITY.md) · [Rules for contributors and AI agents](docs/AGENTS.md)

## Privacy
Your data is only ever visible to you. The app never asks for bank passwords and never stores full account numbers, OTPs or balances.
