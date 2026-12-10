# Planned Buys ("Saving for") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A list of bigger buys saved up for month by month, with set-asides the owner confirms, counted as committed on the Budget card, and a *Bought* action that records the expense once.

**Architecture:** A pure helper (`backend/src/lib/plannedBuys.js`) does the month maths; a `PlannedBuy` + `SetAside` schema and a `plannedBuys` module copied from the `bills`/`targets` patterns serve `/api/planned-buys`, returning items plus `totals`; the frontend adds `totals` to the Budget card's committed figure and a `saving` board widget.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, zod, Vitest + Supertest (backend); React 19, TanStack Query, Vite (frontend).

**Spec:** `docs/superpowers/specs/2026-12-10-planned-buys-design.md`

## Global Constraints

- Money is integer paise in the DB and API; convert only in the UI (`src/lib/money.js`).
- Months are IST calendar months `YYYY-MM` (`backend/src/lib/dates.js`: `istMonthKey`, `currentIstMonth`).
- Every query includes `userId`; another user's item returns 404.
- Every route validates with zod through `validate`; errors are `AppError(code, status, message)`.
- Limits: price 100 – 1,000,000,000 paise; name 1–60 chars (trimmed); buy-by from this month to 60 months ahead; at most 20 open items (`409 TOO_MANY`).
- Demo account: every write returns `403 DEMO_READ_ONLY` (guard like `budgets.service.js:29`).
- Set-asides are never transactions; only *Bought* creates one (`EXPENSE`, `source: 'MANUAL'`, fingerprint `buy:<id>`).
- No new dependencies. No glows; Lab notebook style; respects Hide amounts and reduced motion.
- Before finishing: `npm test` and `npm run lint` in `backend/`, `npm run lint` and `npm run build` in `frontend/`.

## Review Focus

1. **Bought in the same month it was ticked**: committed must equal expense − saved-before-this-month (laptop example → ₹20,000), not ₹0 and not ₹60,000. Test in Task 1 (`totalsFor`).
2. **A skipped month**: next month's plan is the remainder ÷ months left, rounded up to the rupee, and ticking doesn't change the plan for the same month. Test in Task 1.
3. **Buy-by in the past**: months left is 1, status `late`, plan is the whole remainder. Test in Task 1.
4. **Undo Bought, then Bought again**: the fingerprint must not 409 after undo (the old transaction is deleted). Test in Task 2.
5. **Old saved layouts (v1–v3)** get the *Saving for* widget under Target exactly once; a removed widget stays removed. Checked in Task 4 by `layout.test.js` (backend schema accepts v4) and a manual `repair()` check in the browser.

---

### Task 1: Month maths helper

**Files:** Create `backend/src/lib/plannedBuys.js`, test `backend/src/lib/plannedBuys.test.js`.

**Interfaces — Produces (CommonJS):**
- `monthsLeft(thisMonth: string, buyBy: string) => number` (inclusive, min 1)
- `planFor({ pricePaise, savedBeforePaise, monthsLeft }) => number` (ceil to 100 paise, min 0)
- `statusFor({ item, savedPaise, thisMonth }) => 'saving'|'ready'|'late'|'bought'` (bought wins, then ready when saved ≥ price, then late when buyBy < thisMonth)
- `present(item, setAsides, thisMonth) => { id, name, pricePaise, buyBy, categoryId, boughtAt, paidPaise, savedPaise, savedBeforePaise, tickedPaise|null, plannedPaise, monthsLeft, status }` (`item` is a PlannedBuy row; `setAsides` its rows)
- `totalsFor(presented[], thisMonth) => { setAsidePaise, coveredPaise }`: setAside = Σ over non-bought of (tickedPaise ?? plannedPaise); covered = Σ over items whose `boughtAt` is in `thisMonth` of min(savedBeforePaise, paidPaise).

- [ ] **Step 1: Failing tests** with fixed months (`'2027-01'` etc.):
  - `monthsLeft('2027-01','2027-03') === 3`; `monthsLeft('2027-03','2027-01') === 1`.
  - `planFor({pricePaise: 6_000_000, savedBeforePaise: 0, monthsLeft: 3}) === 2_000_000`; with 1,000,001 left over 3 months → 333_400 (rounded up to the rupee); saved ≥ price → 0.
  - Skipped month: price ₹60,000, Jan tick ₹20,000, `present(...,'2027-03')` with buyBy `'2027-03'` → `plannedPaise 4_000_000`, `savedBeforePaise 2_000_000`.
  - Ticking this month leaves `plannedPaise` unchanged and sets `tickedPaise`.
  - Late: buyBy `'2026-11'`, thisMonth `'2027-01'`, saved ₹10,000 of ₹30,000 → `status 'late'`, `monthsLeft 1`, `plannedPaise 2_000_000`.
  - `totalsFor`: laptop bought `2027-03-15` for ₹60,000 with Jan+Feb+Mar ticks of ₹20,000 → `{ setAsidePaise: 0, coveredPaise: 4_000_000 }`; plus an open item planned ₹8,000 un-ticked → `setAsidePaise 800_000`; paid less than saved (₹30,000) → covered ₹30,000; bought in an earlier month → not covered and not listed in totals.
- [ ] **Step 2:** `cd backend && npx vitest run src/lib/plannedBuys.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement. Month keys compare as strings; month arithmetic on `year*12+month`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** `git commit -m "feat(planned-buys): month maths for set-asides and budget totals"`.

### Task 2: Schema, migration and `/api/planned-buys`

**Files:** Modify `backend/prisma/schema.prisma` (models per spec §Data, relations on User, Category, Transaction); create `backend/prisma/migrations/20261210130000_planned_buys/migration.sql` (via `npx prisma migrate dev --name planned_buys --create-only`, then add CHECKs: `"pricePaise" BETWEEN 100 AND 1000000000`, `"buyBy" ~ '^\d{4}-(0[1-9]|1[0-2])$'`, `"amountPaise" > 0`, same month regex on `SetAside.month`, `"paidPaise" IS NULL OR "paidPaise" BETWEEN 100 AND 1000000000`); create `backend/src/modules/plannedBuys/plannedBuys.{routes,controller,schema,service,test}.js`; mount in `backend/src/app.js` at `/api/planned-buys`; add `plannedBuys` + `setAsides` datasets in `account.schema.js` DATASETS (`'planned-buys'`, `'set-asides'`) and `account.service.js`; demo items in `backend/prisma/seed.js` (two made-up items, e.g. "Standing desk" ₹24,000 by +2 months with last month ticked ₹8,000, "Phone" ₹45,000 by +5 months).

**Interfaces:**
- Consumes: Task 1 helpers.
- Produces: `GET /api/planned-buys` → `{ data: { items: present[], totals: { setAsidePaise, coveredPaise } } }` (open items + items bought this month, sorted by `buyBy` then `createdAt`); `POST /` `{ name, pricePaise, buyBy, categoryId? }` → 201 item; `PATCH /:id` (any subset; 409 `ALREADY_BOUGHT` if bought); `DELETE /:id` → 204; `PUT /:id/set-aside` `{ amountPaise }` (≤ price − savedBefore, else 400) → item; `DELETE /:id/set-aside` → item (404 `NOT_SET_ASIDE` if none this month); `POST /:id/bought` `{ paidPaise }` → item (409 `ALREADY_BOUGHT`); `DELETE /:id/bought` → item (409 `NOT_BOUGHT`). Writes after `bought` return the presented item.
- Bought/undo run in `prisma.$transaction` like `payBill`/`unpayBill` (`bills.service.js:57-103`); categoryId checked with the same `ownedCategoryId` pattern.

- [ ] **Step 1: Failing Supertest tests** in `plannedBuys.test.js` (pattern: `targets.test.js`, `monthOffset` helper):
  - create → 201, list shows it with `plannedPaise` = price ÷ months left, `status 'saving'`; totals.setAsidePaise equals it.
  - validation: price 99 → 400; buyBy last month → 400; buyBy +61 months → 400; 21st open item → 409.
  - tick → `tickedPaise` set, `savedPaise` up; tick more than left → 400; undo → `tickedPaise null`.
  - bought `{ paidPaise }` → status `bought`, one EXPENSE transaction titled with the name; again → 409; undo → transaction gone, status back; bought again → 200 (Review Focus 4).
  - PATCH a bought item → 409; DELETE an item with set-asides → 204 and its set-asides gone.
  - another user's id on GET-by-write routes (PATCH, set-aside, bought, DELETE) → 404.
  - demo user write → 403 `DEMO_READ_ONLY` (use the demo helper the budgets test uses).
  - export `planned-buys` and `set-asides` CSV → 200 with header rows `name,price_inr,buy_by,saved_inr,bought_on,paid_inr` and `item,month,amount_inr`.
- [ ] **Step 2:** `npx prisma migrate dev` on the test DB per `backend/tests/helpers.js` setup, then `npx vitest run src/modules/plannedBuys` → FAIL (404 routes).
- [ ] **Step 3:** Implement module, export and seed.
- [ ] **Step 4:** `npm test` → all PASS; `npm run lint` clean.
- [ ] **Step 5:** Apply the migration to the local dev DB (`npx prisma migrate deploy`), then `git commit -m "feat(planned-buys): planned buys and monthly set-asides API"`.

### Task 3: Budget card counts set-asides

**Files:** Modify `frontend/src/api/index.js` (`plannedBuysApi = { list, create, update, remove, setAside, undoSetAside, bought, undoBought }`, `keys.plannedBuys = ['planned-buys']`), create `frontend/src/features/dashboard/usePlannedBuys.js`, modify `frontend/src/lib/budget.js`, `useBudget.js`, `BudgetCard.jsx`.

**Interfaces:**
- Produces: `usePlannedBuys()` (query on `keys.plannedBuys`, returns `data: { items, totals }`); `usePlannedBuyMutations()` → `{ create, update, remove, setAside, undoSetAside, bought, undoBought }`, each invalidating `keys.plannedBuys` and the dashboard keys (and `keys.transactions` for bought/undo).
- `committedPaise({ spentPaise, bills, planned, now })` where `planned = { setAsidePaise, coveredPaise } | undefined` adds `setAsidePaise − coveredPaise`.
- `useBudgetNumbers()` gains `setAsidePaise` (setAside − covered) and waits on the planned-buys query in `loading`/`error`/`retry`; `duePaise` stays bills only (= committed − spent − setAsidePaise).

- [ ] **Step 1:** Implement; Budget card breakdown gets a **Set aside** figure next to *Bills still due*, shown only when > 0.
- [ ] **Step 2:** `cd frontend && npm run lint && npm run build` → clean.
- [ ] **Step 3:** Browser check on :5173 (demo account): Budget card's committed rises by the seeded set-aside; Rainy sky still renders.
- [ ] **Step 4:** `git commit -m "feat(dashboard): budget counts this month's set-asides"`.

### Task 4: *Saving for* widget

**Files:** Create `frontend/src/features/dashboard/SavingForCard.jsx`, `saving.css`; modify `board/widgets.jsx`, `board/layout.js` (id `'saving'`, `SIZES.saving = { w: 12, h: 3, minW: 6, minH: 2 }`, layout v4: `withSaving` inserts under Target, else under Budget, else top; every `v: 3` → `v: 4`; `repair()` accepts 1–4 and applies `withSaving` when `raw.v < 4`), `backend/src/modules/dashboard/dashboard.schema.js` (`'saving'` in WIDGET_IDS, `v` 1–4), `layout.test.js` (a v4 case; bad version → `v: 5`).

- Card per spec §UI: header "₹X this month" + *Add*; rows sorted by buy-by: name, price, "by Mar", bar (saved ÷ price, tint fill), saved, one action button (tick / ✓ undo / *Bought* when ready / late label). Item menu: Edit, Bought, Delete (confirm). Add/Edit form modelled on `AddBillModal.jsx` (name, price ₹, buy-by month input, category). Bought asks the price paid (prefilled). Empty state copy: "Planning a bigger buy? Add it and save up month by month." Demo writes show the 403 message as the existing cards do. Amounts via the shared money component so Hide amounts blurs them.

- [ ] **Step 1:** Backend `layout.test.js` v4 case → run, FAIL; update schema → PASS.
- [ ] **Step 2:** Implement layout, widget, card.
- [ ] **Step 3:** `npm run lint && npm run build` (frontend), `npm test` (backend) → clean.
- [ ] **Step 4:** Browser check, view only, on the demo account (writes are covered by the Supertest tests; never change the owner's own account): widget renders the seeded items under Target, an Add attempt shows the demo message, phone width stacks it under Target, reduced motion still.
- [ ] **Step 5:** `git commit -m "feat(dashboard): Saving for widget"`.

### Task 5: Docs

- [ ] PRD: §3 row "Planned buys (F35)", F35 requirement row, Overview screen row, data line (`PlannedBuy`, `SetAside`), gaps line. API.md: section + export datasets. DATABASE.md: ER lines and models. DESIGN.md: widget paragraph.
- [ ] `git commit -m "docs: planned buys (F35) in the PRD, API, database and design docs"`.
