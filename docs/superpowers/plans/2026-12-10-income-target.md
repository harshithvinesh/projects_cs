# Income Target Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A monthly "keep after tax" target with a Target card on the Overview that shows billed against billing needed, pace, and how many more sessions to take.

**Architecture:** A pure tax module (`backend/src/lib/tax.js`) with a slab table per financial year; an `IncomeTarget` table and `targets` module copied from the `budgets` pattern (carry-forward, one-off); one `GET /api/dashboard/target` endpoint that combines sessions and the tax module; a `target` board widget on the frontend.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, zod, Vitest + Supertest (backend); React 19, TanStack Query, Vite (frontend).

**Spec:** `docs/superpowers/specs/2026-12-10-income-target-design.md`

## Global Constraints

- Money is integer paise everywhere in the database and API; convert only in the UI (`src/lib/money.js`).
- Months and days are worked out in Asia/Kolkata (`backend/src/lib/dates.js`); the financial year runs April–March, labelled like `"2026-27"`.
- Every query on user data includes `userId`; another user's records return 404 or are never counted.
- Every route validates with zod through the `validate` middleware; errors are `AppError(code, status, message)`.
- CANCELLED sessions never count anywhere in this feature (billed, FY-to-date, average fee).
- The UI never shows tax section numbers; it says "presumptive income (50% of receipts)" and "tax rebate", and always labels tax as an estimate with a link to `https://www.incometax.gov.in`.
- No pop-ups, alerts or red warnings for being behind pace; no glows.
- Demo account: saving a target returns `403 DEMO_READ_ONLY`; the frontend keeps the demo's target in `sessionStorage` like its budget.
- No new dependencies.
- Before finishing: `npm test` and `npm run lint` in `backend/`, `npm run lint` and `npm run build` in `frontend/`.

## Review Focus

1. **A month with sessions but no target**: the card must show billed and the "set a target" prompt, not crash or show ₹0 needed. Test in Task 3 (`estimate: 'no_target'` with `billedPaise > 0`).
2. **Average fee from only very old sessions** (none in the last 90 days): `sessionsMore` must be `null`, never Infinity or NaN. Test in Task 3.
3. **Billed already above billing needed**: `sessionsMore` must be `0` and the card says "Target reached", never a negative number. Test in Task 3.
4. **Last day of the month and the 1st**: pace uses IST days, so `daysElapsed` is 1 on the 1st and equals `daysInMonth` on the last day. Test in Task 3 with a fixed `now`.
5. **A saved layout without the Budget widget**: the Target card goes to the top of the board, and an old v2 layout is upgraded exactly once (a removed Target stays removed afterwards). Checked in Task 4 with `layout.test.js` for the backend schema and a manual check of `repair()` in the browser.

---

### Task 1: Tax module

**Files:**
- Create: `backend/src/lib/tax.js`
- Test: `backend/src/lib/tax.test.js`

**Interfaces:**
- Produces (CommonJS exports):
  - `FY_TABLES: { [fy: string]: { slabs: Array<{ upToPaise: number|null, ratePct: number }>, rebateLimitPaise: number, rebateMaxPaise: number, cessPct: number } }`
  - `fyOf(date: Date) => string` (e.g. `"2026-27"`, IST)
  - `fyMonthsLeft(date: Date) => number` (months left in the FY including this one: April → 12, March → 1)
  - `ratesFor(fy: string) => { fy: string, table }` (the latest table at or before `fy`; the returned `fy` says which)
  - `slabTax(incomePaise: number, table) => number`
  - `incomeTax(incomePaise: number, table) => number` (slab tax, rebate, marginal relief, then cess; rounded to whole paise)
  - `presumptiveIncome(receiptsPaise: number) => number` (`Math.round(receipts / 2)`)
  - `RECEIPTS_LIMIT_PAISE = 7_500_000_00`, `SURCHARGE_FROM_PAISE = 5_000_000_00`
  - `neededBilling({ keepPaise, fyBilledBeforePaise, monthsLeft, table }) => { neededPaise: number, ratePct: number } | { overLimit: true }`

- [ ] **Step 1: Confirm the FY 2026-27 figures officially.** Open the new-regime slab page and the rebate page on `https://www.incometax.gov.in`. Expected values: nil up to ₹4 L, 5% to ₹8 L, 10% to ₹12 L, 15% to ₹16 L, 20% to ₹20 L, 25% to ₹24 L, 30% above; rebate up to ₹60,000 for income up to ₹12 L; cess 4%; presumptive receipts limit ₹75 L. If any figure differs, use the official one, note it in the ledger as a Ruling, and change the test values below to match. Put the URL of each page you checked in a comment above `FY_TABLES`. If the site can't be reached, stop and ask: shipping waits on this check.

- [ ] **Step 2: Write the failing tests** in `backend/src/lib/tax.test.js` (amounts in rupees × 100):

```js
const L = (lakh) => lakh * 100_000 * 100;
const t = ratesFor('2026-27').table;
it('nil up to 4 L and at 12 L (rebate)', () => {
  expect(incomeTax(L(4), t)).toBe(0);
  expect(incomeTax(L(12), t)).toBe(0);
});
it('13 L pays slab tax plus 4% cess', () => {
  expect(slabTax(L(13), t)).toBe(75_000 * 100);
  expect(incomeTax(L(13), t)).toBe(78_000 * 100);
});
it('marginal relief just above 12 L', () => {
  expect(incomeTax(L(12.5), t)).toBe(52_000 * 100); // capped at the 50,000 above 12 L, plus cess
});
it('presumptive income is half the receipts', () => expect(presumptiveIncome(L(20))).toBe(L(10)));
it('fyOf and fyMonthsLeft use IST', () => {
  expect(fyOf(new Date('2026-03-31T19:00:00Z'))).toBe('2026-27'); // 1 Apr 00:30 IST
  expect(fyMonthsLeft(new Date('2026-04-10T06:00:00Z'))).toBe(12);
  expect(fyMonthsLeft(new Date('2027-03-10T06:00:00Z'))).toBe(1);
});
it('an FY without a table uses the latest earlier one', () => expect(ratesFor('2030-31').fy).toBe('2026-27'));
it('no tax when the projected year stays under the rebate', () => {
  const r = neededBilling({ keepPaise: L(0.5), fyBilledBeforePaise: 0, monthsLeft: 12, table: t });
  expect(r.neededPaise).toBe(L(0.5));
  expect(r.ratePct).toBe(0);
});
it('a bigger target never needs less billing', () => {
  const a = neededBilling({ keepPaise: L(2), fyBilledBeforePaise: L(10), monthsLeft: 6, table: t });
  const b = neededBilling({ keepPaise: L(2.5), fyBilledBeforePaise: L(10), monthsLeft: 6, table: t });
  expect(b.neededPaise).toBeGreaterThanOrEqual(a.neededPaise);
  expect(a.neededPaise % 10_000).toBe(0); // nearest ₹100
});
it('over the receipts limit or into surcharge gives overLimit', () => {
  expect(neededBilling({ keepPaise: L(10), fyBilledBeforePaise: L(70), monthsLeft: 2, table: t })).toEqual({ overLimit: true });
});
```

- [ ] **Step 3: Run** `cd backend && npx vitest run src/lib/tax.test.js`. Expected: FAIL, module not found.

- [ ] **Step 4: Implement `backend/src/lib/tax.js`.** `incomeTax`: `slab = slabTax(i)`; if `i <= rebateLimit` the tax is `max(0, slab − rebateMax)`; else `min(slab, i − rebateLimit)` (marginal relief); then `× (1 + cess/100)`, rounded. `neededBilling` (spec §4): binary search X between `keepPaise` and `3 × keepPaise` in ₹100 steps for the smallest X with `X × (1 − rate(X)) ≥ keepPaise`, where `R(X) = fyBilledBeforePaise + X × monthsLeft` and `rate(X) = incomeTax(presumptiveIncome(R), table) / R` (0 when R is 0). Return `{ overLimit: true }` when no X in range satisfies it, or when, for the found X, `R(X) > RECEIPTS_LIMIT_PAISE` or `presumptiveIncome(R(X)) > SURCHARGE_FROM_PAISE`. (Judge the limit on the X actually needed, never on the search's upper bound, or modest targets late in a big year would wrongly lose their estimate.) Add a test: `neededBilling({ keepPaise: L(1), fyBilledBeforePaise: L(50), monthsLeft: 2, table: t })` is not `overLimit`. `ratePct` is `rate × 100` rounded to one decimal.

- [ ] **Step 5: Run** the same command. Expected: PASS (all 9).

- [ ] **Step 6: Commit** `git add backend/src/lib/tax.js backend/src/lib/tax.test.js && git commit -m "feat(tax): new-regime estimate with presumptive income, rebate and marginal relief"`

---

### Task 2: IncomeTarget table and targets module

**Files:**
- Modify: `backend/prisma/schema.prisma` (model `IncomeTarget`, relation `incomeTargets IncomeTarget[]` on `User`)
- Create: `backend/prisma/migrations/<timestamp>_add_income_target/migration.sql` (with `CHECK ("keepPaise" BETWEEN 100 AND 1000000000)`, like the budget migration)
- Create: `backend/src/modules/targets/targets.routes.js`, `targets.controller.js`, `targets.service.js`, `targets.schema.js`, `targets.test.js`
- Modify: `backend/src/app.js` (mount `app.use('/api/income-targets', targetRoutes)` next to budgets)
- Modify: `backend/src/modules/account/account.schema.js` (`DATASETS` gets `'targets'`), `account.service.js` (a `targets` exporter: `month`, `keep_inr`, `keep_paise`, `one_off`), `account.test.js` (the new dataset exports)
- Modify: `backend/tests/helpers.js` `resetDb` if it lists tables explicitly

**Interfaces:**
- Produces: `targetsService.monthTarget(userId, month: string) => Promise<{ month, keepPaise: number|null, source: 'set'|'carried'|'none', oneOff: boolean }>` (used by Task 3); routes `GET /api/income-targets?from&to`, `PUT /api/income-targets/:month` body `{ keepPaise, oneOff }`, `DELETE /api/income-targets/:month`, responses shaped exactly like `/api/budgets` with `keepPaise` in place of `amountPaise`.

- [ ] **Step 1: Write the failing tests** in `targets.test.js`, copying `budgets.test.js`'s structure with `keepPaise`: lists 6 months none set; PUT then carried forward into later months; one-off doesn't carry; DELETE clears; `keepPaise: 50` → 400 `VALIDATION_ERROR`; month 30 months back → 400; **the other user's GET never lists my target and DELETE on my month affects only theirs**; demo (`signup` the `DEMO_EMAIL`, see `demo.test.js`) PUT → 403 `DEMO_READ_ONLY`. In `account.test.js`: `GET /api/account/export/targets` returns a CSV with header `month,keep_inr,keep_paise,one_off`.
- [ ] **Step 2: Run** `cd backend && npx vitest run src/modules/targets src/modules/account`. Expected: FAIL (404 routes, unknown dataset).
- [ ] **Step 3: Add the model and migration**, then `npx prisma migrate dev --name add_income_target` against the test database URL from `tests/globalSetup.js`. Implement the module by copying `budgets/` (same `MAX_BACK`, `MAX_AHEAD`, `MAX_SPAN`, carry-forward and demo rule; demo message "The demo account's target can't be saved."). Export `monthTarget` from the service.
- [ ] **Step 4: Run** the same command, then the full `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(targets): monthly keep target carried forward like the budget`.

---

### Task 3: Dashboard target endpoint

**Files:**
- Modify: `backend/src/modules/dashboard/dashboard.service.js` (add `targetOverview`), `dashboard.routes.js`, `dashboard.schema.js`
- Create: `backend/src/modules/dashboard/target.test.js`

**Interfaces:**
- Consumes: `monthTarget` (Task 2); `fyOf`, `fyMonthsLeft`, `ratesFor`, `neededBilling` (Task 1).
- Produces: `GET /api/dashboard/target?keepPaise=` (optional, int 100–1,000,000,000, for the editor's preview; overrides the saved target) → `{ data: TargetOverview }`, where `TargetOverview = { month, keepPaise|null, source, billedPaise, receivedPaise, owedPaise, avgFeePaise|null, neededPaise|null, ratePct|null, estTaxPaise|null, keptSoFarPaise|null, sessionsMore|null, pace: { expectedPaise, daysElapsed, daysInMonth, onPace }|null, estimate: 'no_target'|'over_limit'|'ok', ratesFy }`. Service signature: `targetOverview(userId, { keepPaise } = {}, now = new Date())`.

- [ ] **Step 1: Write the failing tests** in `target.test.js` (create clients and consultations through the existing API, as `tds.test.js` does):
  - two PAID (₹5,000, TDS ₹500 each) and one UNPAID (₹4,000, TDS ₹400) this month, plus one CANCELLED (₹9,000): `billedPaise` 1,400,000; `receivedPaise` 900,000; `owedPaise` 360,000; `avgFeePaise` 466,667 (rounded); CANCELLED not counted.
  - no target but sessions → `estimate: 'no_target'`, `billedPaise > 0`, `neededPaise`, `sessionsMore`, `pace` all `null`.
  - `?keepPaise=5000000` with small earnings → `estimate: 'ok'`, `neededPaise` 5,000,000, `ratePct` 0, `sessionsMore` = `ceil((5,000,000 − billed) / avg)`.
  - billed above needed (`?keepPaise=100000`) → `sessionsMore` 0.
  - only sessions older than 90 days → `avgFeePaise` null and `sessionsMore` null.
  - service called directly with `now` = the 1st of a month 10:00 IST → `pace.daysElapsed` 1; last day → equals `daysInMonth`.
  - **another user's sessions never count** (billed 0 for a fresh user).
  - `?keepPaise=5` → 400.
- [ ] **Step 2: Run** `cd backend && npx vitest run src/modules/dashboard/target.test.js`. Expected: FAIL (route 404).
- [ ] **Step 3: Implement `targetOverview`.** Sessions where `userId`, `status: { not: 'CANCELLED' }`: this month (IST bounds from `dates.js`), FY start to this month's start (`fyBilledBeforePaise`), and the last 90 days (average). `estimate` checks in order: no keep → `'no_target'`; `neededBilling` returns `overLimit` → `'over_limit'` (billed, received and owed still filled); else `'ok'`. `estTaxPaise = round(needed × rate)`, `keptSoFarPaise = round(billed × (1 − rate))`, `pace.expectedPaise = round(needed × daysElapsed / daysInMonth)`, `onPace = billed ≥ expected`. Route `router.get('/target', validate({ query: targetQuery }), …)`.
- [ ] **Step 4: Run** the same command, then the full `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(dashboard): target overview with billing needed, pace and sessions to go`.

---

### Task 4: Target widget in the board layout

**Files:**
- Modify: `backend/src/modules/dashboard/dashboard.schema.js` (`WIDGET_IDS` gets `'target'`; `v` accepts `1 | 2 | 3`), `backend/src/modules/dashboard/layout.test.js`
- Modify: `frontend/src/features/dashboard/board/layout.js` (`WIDGET_IDS`, `SIZES.target = { w: 12, h: 2, minW: 6, minH: 2 }`, layout `v: 3`, `DEFAULT_LAYOUT` with target right under budget, `repair()` upgrade)

**Interfaces:**
- Produces: widget id `'target'` (Task 5 registers its render in `widgets.jsx`).

- [ ] **Step 1: Write the failing test** in `layout.test.js`: `PUT /api/dashboard/layout` with `{ v: 3, desktop: [{ id: 'target', x: 0, y: 0, w: 12, h: 2 }], phone: null }` → 200 and reads back; `v: 4` → 400.
- [ ] **Step 2: Run** `cd backend && npx vitest run src/modules/dashboard/layout.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Backend schema as above. Frontend `repair()`: v1 → as today, then add target; v2 → insert `{ id: 'target', x: 0, w: 12, h: 2 }` right under the budget item (shift items at or below it down by 2), or at `y: 0` if there's no budget item; phone order puts `'target'` after `'budget'` (or first). Output is always `v: 3`, so the upgrade runs once; a v3 layout without target stays without it. Every other `v: 2` literal in `layout.js` becomes `v: 3`.
- [ ] **Step 4: Run** the test, the full backend `npm test`, and `cd frontend && npm run lint`. Expected: PASS, no lint errors.
- [ ] **Step 5: Commit** `feat(board): a target widget under the budget, layouts upgraded once`.

---

### Task 5: Target card

**Files:**
- Create: `frontend/src/features/dashboard/TargetCard.jsx`, `target.css`, `useTarget.js`
- Modify: `frontend/src/api/index.js` (`targetsApi = { list, save, clear }` like `budgetsApi`; `dashboardApi.target(params)`; `keys.target: ['target']`, `keys.targets: ['targets']`), `frontend/src/features/dashboard/board/widgets.jsx` (`target: { title: 'Target', hint: 'What you want to keep this month, after tax', render: () => <TargetCard /> }`)

**Interfaces:**
- Consumes: Task 2 routes, Task 3 `TargetOverview`, Task 4 widget id.
- Produces: `useTargetOverview(previewKeepPaise?: number)`, `useSaveTarget()`, `useClearTarget()` in `useTarget.js`, following `useBudget.js` (demo: target in `sessionStorage` under its own key, sent as `keepPaise` to the overview).

- [ ] **Step 1: Build the card** per spec §6, top to bottom:
  1. "Target · *{Month YYYY}*" and the keep amount.
  2. A bar (tint fill) for `billedPaise / neededPaise`, with a tick at `pace.expectedPaise`.
  3. "₹X billed of ₹N needed · on pace" or "· behind pace".
  4. "About **{sessionsMore} more sessions** at your ₹{avg} average", or "Target reached" when it's 0, or nothing when null.
  5. A row: Received · Still owed · Est. tax ≈ ₹{estTax}.
  6. "How this is worked out" (a `<details>`): presumptive income (50% of receipts), new regime, tax rebate, cess, spread over the year; TDS counts as tax already paid; an estimate, not tax advice; link to `https://www.incometax.gov.in`; "using FY {ratesFy} rates" when `ratesFy` isn't the current FY.

  The states:
  - `'no_target'`: "Set what you want to keep this month" with an Edit button, and billed shown.
  - `'over_limit'`: "Estimate not available at this income", with the billed meter only.
  - Loading: `Skeleton`.
  - Error: `ErrorState` with retry.

  Every ₹ value goes through the same formatter as the Budget card, so hide amounts (F25) applies.
- [ ] **Step 2: Build the editor** like the Budget card's: an amount input and a slider (max: 3× the last 3 months' average billed, at least ₹1,00,000), a "This month only" toggle, Save, Clear, and a live preview through `useTargetOverview(draft)`.
- [ ] **Step 3: Check it in the browser** (`npm run dev` in `frontend/`, API running) on a test account, not the owner's:
  - No target → the prompt shows.
  - Set ₹50,000 → the meter, pace and sessions line show.
  - "This month only" → next month shows none.
  - Clear works.
  - Demo login → the target works within the tab and a reload of the tab keeps it.
  - Hide amounts blurs every value.
  - Phone width (375 px) → the card stacks cleanly.
  - Effects off → nothing moves.
- [ ] **Step 4: Run** `cd frontend && npm run lint && npm run build`. Expected: no errors, build succeeds.
- [ ] **Step 5: Commit** `feat(dashboard): Target card with the meter, pace, sessions to go and tax estimate`.

---

### Task 6: Docs

**Files:**
- Modify: `docs/PRD.md`:
  - §3: a new "Income target (F34)" row with files.
  - §6: an F34 row in "Insight and safety", marked ✅.
  - §7: the Overview row mentions the Target card.
  - §8: `IncomeTarget` in the data summary.
- Modify: `docs/API.md` (the three `/api/income-targets` routes and `GET /api/dashboard/target`), `docs/DATABASE.md` (the `IncomeTarget` model and its CHECK)

- [ ] **Step 1: Update** the three docs as listed, in the same voice as the neighbouring rows.
- [ ] **Step 2: Run** `cd backend && npm test && npm run lint` and `cd frontend && npm run lint && npm run build`. Expected: all pass.
- [ ] **Step 3: Commit** `docs: income target (F34) in the PRD, API and database docs`.
