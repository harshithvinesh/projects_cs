# Income target (design)

Status: waiting for approval · Date: 2026-12-10 · Feature: new, numbered **F34** in `docs/PRD.md` when built

## 1. Why

The owner bills clients per session and wants to decide, during the month, **whether to take on more sessions**. Today the Overview caps spending (the Budget card) but nothing says how much is enough to earn. The target answers one question: *"to keep what I want this month, how many more sessions do I need?"*

## 2. What the owner decided

- The target is **what I want to keep after tax** this month (e.g. "keep ₹1,00,000"). The app works backwards to how much needs to be billed.
- **Billed drives the meter**: every session dated this month, paid or unpaid, at its full fee. A late-paying client never makes it look like more sessions are needed.
- **Received is shown underneath**: money in from paid sessions (fee − TDS), plus what is still owed.
- **Approach A**: its own table and module, set up like the monthly budget (one amount that carries forward, an optional amount for one month only, history), and its own **Target** card on the Overview.

## 3. Goals, non-goals, anti-goals

**Goals**
- Set, change or clear a monthly keep target; it carries forward like the budget; a one-month-only amount is possible.
- A Target card shows: the meter (billed against billing needed), on pace or behind for today's date, "about N more sessions at your average fee", received and still owed, and the estimated tax.
- The tax estimate lives in one tested module with a slab table per financial year, reusable later by F21 (advance tax helper).

**Non-goals (v1)**
- The old tax regime, deductions (80C etc.), surcharge (income above ₹50 L), capital gains, salary income.
- Keeping after **expenses** (this is after tax only; the Budget card covers spending).
- Advance tax dates and reminders (F21), and per-client targets.
- Counting income that isn't a session (manual income transactions). *My call*: v1 counts sessions only, because the question is "how many sessions"; see §9.

**Anti-goals (failure even if it works)**
- Reading as tax advice or an exact tax figure. It is always labelled an estimate, with "how this is worked out" and a link to the income-tax portal.
- Nagging. No pop-ups, alerts or red warnings; behind pace is stated plainly in the card only.
- Glows or effects that clash with the app's ink/flat style (the seasonal touch comes later, as a demo first).

## 4. How the numbers work

All money is integer paise. Months and dates use Asia/Kolkata. The financial year (FY) runs April–March.

**Billed this month (B)**: sum of `feePaise` of the user's consultations dated in the month with status PAID or UNPAID. CANCELLED sessions never count, anywhere in this feature, matching every other dashboard query.
**Received**: sum of `feePaise − tdsPaise` of those with status PAID. **Still owed**: the same for UNPAID.
**Average fee**: mean `feePaise` of the user's PAID or UNPAID consultations in the last 90 days. None → no session count is shown.

**Tax estimate (new regime, section 44ADA presumptive)**
- Taxable income = 50% of the year's gross receipts (44ADA).
- `slabTax(income)` from the FY table, then the **87A rebate** (resident individual, income up to the rebate limit pays nil), then **marginal relief** just above the limit (tax may not exceed the income above the limit), then **4% health and education cess**.
- TDS is tax paid in advance, so it **does not** reduce what you keep. It only affects what has arrived so far.

**Billing needed this month (N)**: the monthly billing X whose after-tax share equals the keep target K. The year is projected so tax isn't front-loaded into March:
- `R(X) = FY billed before this month (PAID + UNPAID) + X × (months left in the FY, including this one)`
- `rate(X) = tax(0.5 × R(X)) / R(X)` (0 when R is 0)
- Find the smallest X (to the nearest ₹100) with `X × (1 − rate(X)) ≥ K`, by binary search between K and 3K.

**Kept so far ≈** `B × (1 − rate(N))`. **Estimated tax this month ≈** `N × rate(N)`.
**Pace**: expected billed by today = `N × days elapsed ÷ days in month`. On pace when `B ≥` expected.
**Sessions more** = `ceil((N − B) ÷ average fee)` when `B < N` and an average exists; "Target reached" when `B ≥ N`.

**Limits**: when projected receipts pass the 44ADA limit (₹75 L; ₹50 L if cash receipts exceed 5%; v1 assumes the ₹75 L case), or taxable income passes ₹50 L (surcharge), the card shows "Estimate not available at this income" and keeps the billed meter only.

**Slab table (FY 2026-27, new regime)**: the plan includes a task to confirm these against the Income Tax Department's own pages (incometax.gov.in) and record the page used in a comment next to the table; shipping waits on that check. Figures: nil to ₹4 L, 5% to ₹8 L, 10% to ₹12 L, 15% to ₹16 L, 20% to ₹20 L, 25% to ₹24 L, 30% above. Rebate: up to ₹60,000 for income up to ₹12 L. These come from secondary sources (sites listed in §11). The Income-tax Act, 2025 renumbers sections from April 2026, so the UI never shows section numbers: it says "presumptive income (50% of receipts)" and "tax rebate".

## 5. Data and API

**Prisma model `IncomeTarget`** (migration `add_income_target`):
`id` uuid · `userId` (cascade delete) · `month` `VarChar(7)` "YYYY-MM" · `keepPaise` Int (CHECK 100 to 1,000,000,000) · `oneOff` Boolean default false · `createdAt` · `updatedAt` · `@@unique([userId, month])`.

**Module `backend/src/modules/targets/`** (routes, controller, service, schema, test), mirroring `budgets/` exactly: same month range limits, carry-forward rule (a month's target is its own row, else the latest earlier non-one-off row), demo account refused with `403 DEMO_READ_ONLY`.
- `GET /api/income-targets?from&to` → list with `source` (`set` / `carried` / `none`)
- `PUT /api/income-targets/:month` `{ keepPaise, oneOff }`
- `DELETE /api/income-targets/:month`

**`GET /api/dashboard/target`** → one request for the card, always for the **current month** (Asia/Kolkata); there is no month parameter in v1:
`{ month, keepPaise, source, billedPaise, receivedPaise, owedPaise, avgFeePaise|null, neededPaise|null, ratePct|null, estTaxPaise|null, keptSoFarPaise|null, sessionsMore|null, pace: { expectedPaise, daysElapsed, daysInMonth, onPace }|null, estimate: 'no_target' | 'over_limit' | 'ok', ratesFy: '2026-27' }`. `estimate` is one value, checked in that order. `ratesFy` names the slab table used; when it isn't the current FY the card adds "using FY 2026-27 rates".
It accepts an optional `keepPaise` query (for the editor's live preview), validated like PUT.

**Tax module `backend/src/lib/tax.js`**: `fyOf(date)`, `slabTax(incomePaise, fy)`, `incomeTax(incomePaise, fy)` (rebate, marginal relief, cess), `presumptiveIncome(receiptsPaise)`, `neededBilling({ keepPaise, fyBilledBeforePaise, monthsLeft, fy })`. Slab tables live in one object keyed by FY ("2026-27"); an FY without a table uses the latest one, reported through `ratesFy`.

**CSV export**: add `targets` to the account export datasets (month, keep, one-off).

## 6. Frontend

- **Target card** `frontend/src/features/dashboard/TargetCard.jsx` + `target.css`, registered as a board widget `target` (`frontend/src/features/dashboard/board/widgets.jsx`, `layout.js`): default place right under the Budget card, full width (w 12, h 2, minW 6). Existing saved layouts get it inserted under the budget the same way the budget was added on top (a layout version bump); if a saved layout has no Budget widget, it goes at the top of the board. It can be removed and re-added like any widget.
- Card content, top to bottom: "Target · *December 2026*" and the keep amount; a bar for billed against billing needed (tint fill, a tick for where today's pace should be); a line: "₹X billed of ₹N needed · on pace" or "behind pace"; "About **3 more sessions** at your ₹4,500 average" or "Target reached"; a small row: Received · Still owed · Est. tax ≈ (with "how this is worked out" opening a short explanation and the portal link).
- **Editor** like the budget's: amount input (and slider), "this month only", Save, Clear. Live preview through the `keepPaise` query.
- **States**: loading skeleton; no target → "Set what you want to keep this month" with a button; no sessions in 90 days → no sessions count, just billed vs needed; error → retry; hide amounts (F25) blurs every ₹ value.
- **Demo account**: target kept in `sessionStorage` for the tab, like its budget (`useBudget.js` pattern); the dashboard endpoint is called with `keepPaise` so the card still works.
- **Seasonal touch**: none in v1 beyond the tint; a demo in `docs/design/mood-demos/` comes after, for approval.

## 7. Tests

- `lib/tax.js` unit tests: nil at ₹4 L and at ₹12 L (rebate); ₹13 L → ₹75,000 + cess; ₹12.5 L → marginal relief caps tax at ₹50,000 + cess; 50% presumptive; `neededBilling` returns K when the projected year stays under the rebate; monotonic (a bigger K never needs less billing); over-limit flag.
- Targets endpoints (Supertest): set, carry forward, one-off, clear; validation errors; out-of-range month; **another user's target returns 404 / is never listed**; demo gets `403 DEMO_READ_ONLY`.
- Dashboard target endpoint: billed/received/owed from mixed PAID and UNPAID sessions; average fee over 90 days; pace; another user's sessions never counted.
- Frontend: `npm run build` and `npm run lint`.

## 8. Approaches considered

| | What | Trade-off |
|---|---|---|
| **A (picked)** | Own table and module like the budget, own card, shared tax module | More code, but follows patterns that already work; target and budget stay independent |
| B | A target field on the Budget | Less code, but the budget's carry-forward rules would tie the two, so changing one creates history for the other |
| C | Device-only (localStorage) | Quickest, but not on the account; budget, layout and mood are all saved on the account |

## 9. Calls I made (check these)

1. Sessions only count toward billed; manual income transactions don't (v1).
2. The tax is projected over the whole year, not taken as it falls month by month, so April doesn't look tax-free and March expensive.
3. New regime only; surcharge territory and above the 44ADA limit show no estimate.
4. Average fee over the last 90 days, PAID and UNPAID sessions (cancelled ones never count).
7. The card is always for the current month; the slab figures are confirmed on incometax.gov.in before shipping; no section numbers in the UI.
5. The card sits right under the Budget card, full width, as a board widget.
6. Billing needed is rounded to the nearest ₹100.

## 10. Left to the builder

Exact copy and layout inside the card within DESIGN.md, the editor's slider range (suggest up to 3× the last 3 months' average billed, at least ₹1,00,000), and query keys and hooks following `useBudget.js`.

## 11. Sources for the tax figures (secondary; confirm officially)

- https://filingbase.in/new-tax-regime-slabs/
- https://filingbase.in/rebate-under-section-87a/
- https://www.caclubindia.com/articles/new-tax-regime-fy-202627-complete-slab-rebate-marginal-relief-reference-56353.asp
- https://taxclue.in/guide/income-tax-slab-fy-2026-27
