# Monthly Budget and Budget Weather Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A monthly budget (carried forward, with per-month history and one-off months) shown in a live Budget card at the top of the Overview, driving the Rainy sky through four steps (ink sun → huge cloud → rain → storm); the Sunny sky gains ink clouds.

**Architecture:** A `Budget` table keyed by user + IST month, resolved by "own row, else latest earlier non-one-off row"; a `budgets` backend module. Pure step rules in `src/lib/budget.js`; the card and the sky read the same numbers, with a draft context so the sky follows the slider. Layouts move to v2 to put the card on top once.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, zod, Vitest + Supertest; React 19, TanStack Query, plain CSS, inline SVG. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-budget-weather-design.md`

## Global Constraints
- Money is integer paise; `amountPaise` 100 to 1,000,000,000. Months are `'YYYY-MM'` in Asia/Kolkata.
- Steps (percentage = committed ÷ budget): `< 0.6` sun; `0.6 ≤ p < 0.8` cloud; `0.8 ≤ p ≤ 1` rain; `p > 1` storm. Late bill or session unpaid > 7 days → storm. No budget → p = spent ÷ earned; no budget and earned 0 → sun (late rules still apply).
- Committed = this month's spent + bills unpaid by the Due & owed rule (`!settled && !paidRecently`) with `dueDate` ≤ end of this IST month.
- Budget for month m: m's row; else latest earlier row with `oneOff = false`; else none (`source: 'set' | 'carried' | 'none'`).
- Months editable from 24 months back to 12 months ahead; GET range at most 24 months.
- Demo account: budget writes → 403 `DEMO_READ_ONLY`; frontend keeps the demo's budget in sessionStorage (this tab).
- Every amount in the card is `.num`. Only transform/opacity animate. Still with effects off or reduced motion; paused in a hidden tab. Nothing over the welcome text.
- Colours only from tokens; Sunny's sun unchanged.
- Run before finishing each task: backend `npm test` + `npm run lint`; frontend `npm run lint` + `npm run build`.
- Work on branch `feat/budget-weather` cut from `feat/rainy-sky`.

## Review Focus
1. IST month edges: an expense at 23:30 IST on 31 Dec counts in December; a bill due 31 Dec 23:00 IST counts as committed in December, one due 1 Jan 00:30 IST doesn't. → Task 2 step 1.
2. Inheritance across a one-off: Jan every-month ₹40k, Feb one-off ₹30k → Mar is ₹40k carried, Feb history keeps ₹30k. → Task 1 step 1.
3. "Cancel" or leaving the page mid-drag must put the sky back on the saved budget. → Task 4 step 6.
4. A saved v1 layout where the owner removed widgets: v2 adds only `budget`, never revives removed widgets; removing `budget` in v2 stays removed after reload. → Task 3 step 1.
5. Hide amounts on: every ₹ in the card (bar label, figures, slider value, history) is blurred. → Task 4 step 6.

---

### Task 1: `Budget` table and `/api/budgets`

**Files:**
- Modify: `backend/prisma/schema.prisma` (model `Budget`, relation on `User`)
- Create: `backend/prisma/migrations/20261205120000_budget/migration.sql` (via `npx prisma migrate dev --name budget`, then rename folder if needed)
- Create: `backend/src/modules/budgets/budgets.{routes,controller,service,schema,test}.js`
- Modify: `backend/src/app.js` (`app.use('/api/budgets', budgetRoutes)`), `backend/src/modules/account/account.schema.js` + `account.service.js` (dataset `budgets`), `docs/DATABASE.md`, `docs/API.md`

**Interfaces:**
- Produces: `GET /api/budgets?from=YYYY-MM&to=YYYY-MM` → `{ data: [{ month, amountPaise: number|null, source, oneOff: boolean }] }` (one per month, ascending; default from = 5 months before the current IST month, to = current). `PUT /api/budgets/:month` body `{ amountPaise, oneOff }` → `{ data: entry }`. `DELETE /api/budgets/:month` → 204.
- Service: `resolveMonths(userId, from, to) → entry[]`; `setBudget(user, month, { amountPaise, oneOff })`; `clearBudget(user, month)`. Uses `istMonthKey`/`currentIstMonth` from `backend/src/lib/dates.js`.

- [ ] **Step 1: Write `budgets.test.js`** (pattern of `tasks.test.js`: `resetDb`, `signup`):
  - GET with no rows → 6 entries, all `{ amountPaise: null, source: 'none', oneOff: false }`, last month = current IST month.
  - PUT `2026-01` `{ amountPaise: 4000000, oneOff: false }` → 200; GET `2026-01..2026-03` → `[set 4000000, carried 4000000, carried 4000000]`.
  - PUT `2026-02` `{ amountPaise: 3000000, oneOff: true }` → GET `2026-01..2026-03` → `[set 4000000, set 3000000 (oneOff true), carried 4000000]`.
  - DELETE `2026-02` → 204; Feb back to `carried 4000000`.
  - 400: month `2026-13`, `26-01`, a month 25 months back, 13 months ahead; amount `0`, `99`, `1000000001`, `'abc'`; range over 24 months; `from` after `to`.
  - Another user's GET sees none of `me`'s rows; their PUT on the same month doesn't change `me`'s.
  - Demo account PUT → 403 `DEMO_READ_ONLY`.
  - Account deletion removes the rows; `GET /api/account/export/budgets` returns CSV with header `month,budget_rupees,one_off`.
- [ ] **Step 2:** Run `npm test -- budgets` → FAIL (404 route / missing table).
- [ ] **Step 3:** Add the model (`@@unique([userId, month])`, `month String @db.VarChar(7)`, `amountPaise Int`, `oneOff Boolean @default(false)`, timestamps, `onDelete: Cascade`) plus a DB `CHECK (amount_paise BETWEEN 100 AND 1000000000)` in the migration SQL; generate the migration.
- [ ] **Step 4:** Implement the module (zod: `month` regex `^\d{4}-(0[1-9]|1[0-2])$` plus range check against `currentIstMonth()`; `resolveMonths` reads the user's rows with `month <= to` once and walks forward keeping the last non-one-off amount). Demo check with `isDemoEmail`. Export dataset `budgets` (`rupees()` for the amount).
- [ ] **Step 5:** Run `npm test` and `npm run lint` in `backend/` → all pass.
- [ ] **Step 6:** Docs: DATABASE (`Budget`, ER line), API (three endpoints). Commit `feat(budgets): monthly budget that carries forward, with one-off months`.

### Task 2: Budget step rules

**Files:**
- Create: `frontend/src/lib/budget.js`
- Modify: `frontend/src/lib/storm.js` (export `lateReasons({ bills, owed, now })` → `['bill-late'?, 'client-late'?]`; `stormReasons` keeps working on top of it)
- Test: scratchpad `budget-check.mjs`

**Interfaces:**
- Produces:
  - `committedPaise({ spentPaise, bills, now = new Date() }) → number`
  - `budgetRatio({ budgetPaise, committedPaise, spentPaise, earnedPaise }) → number | null` (null = no budget and no earnings)
  - `stepFor(ratio) → 'sun' | 'cloud' | 'rain' | 'storm'` (null → `'sun'`)
  - `skyStep({ ratio, lateBill, lateClient }) → step` (either late flag → `'storm'`)
  - `STEPS = ['sun', 'cloud', 'rain', 'storm']`

- [ ] **Step 1: Write `budget-check.mjs`**: `stepFor` at 0, 0.5999 → sun; 0.6, 0.7999 → cloud; 0.8, 1 → rain; 1.0001 → storm; null → sun. `budgetRatio` with budget 4000000 and committed 2960000 → 0.74; no budget, spent 300, earned 1000 → 0.3; no budget, earned 0 → null. `committedPaise`: spent 1000 + unpaid bill due 31 Dec 2026 23:00 IST (`2026-12-31T17:30:00Z`) with now 5 Dec → includes it; bill due `2026-12-31T19:00:00Z` (1 Jan 00:30 IST) → excluded; a late unpaid bill due 20 Nov → included; a settled bill → excluded. `skyStep` sun + lateBill → storm. Run under default TZ and `TZ=America/New_York`.
- [ ] **Step 2:** Run → FAIL (module missing).
- [ ] **Step 3:** Implement (IST month end from `dates.js`; reuse the Due & owed settled/paidRecently helpers if exported from `useDues.js`'s module, else move them into `lib/storm.js` and import from both).
- [ ] **Step 4:** Run → pass in both time zones; `rain-check.mjs` still passes.
- [ ] **Step 5:** Lint; commit `feat(ui): budget step rules for the weather`.

### Task 3: Layout v2 with the Budget widget on top

**Files:**
- Modify: `frontend/src/features/dashboard/board/layout.js`, `backend/src/modules/dashboard/dashboard.schema.js`, `backend/src/modules/dashboard/layout.test.js`
- Test: scratchpad `layout-check.mjs`

**Interfaces:**
- Produces: `WIDGET_IDS` gains `'budget'`; `SIZES.budget = { w: 12, h: 3, minW: 6, minH: 2 }`; `DEFAULT_LAYOUT.v = 2` with `{ id: 'budget', x: 0, y: 0, w: 12, h: 3 }` and every other item's `y + 3`; every layout function returns `v: 2`; `repair(raw)` accepts v2 as before, upgrades v1 by inserting `budget` at `y: 0` (others `y + 3`, phone order gets `'budget'` first if not null), anything else → default.

- [ ] **Step 1: Write `layout-check.mjs`** (+ `layout.test.js` cases): v1 default → v2 with budget first and earned at y 3; v1 with `todo` removed → v2 still without `todo`; v1 with phone `['spent','earned']` → `['budget','spent','earned']`; v2 without budget → stays without; backend PUT accepts v2 with `budget` and still accepts v1 (a tab opened before the update), stored as sent; `repair` upgrades it on the next read.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement in `layout.js` and the backend schema (`v: z.union([z.literal(1), z.literal(2)])`, id enum + `'budget'`).
- [ ] **Step 4:** Run the check and backend `npm test -- layout` → pass.
- [ ] **Step 5:** Commit `feat(ui): layout v2 puts the budget card on top`.

### Task 4: Budget card

**Files:**
- Modify: `frontend/src/api/index.js` (`budgetsApi = { list(params), save(month, body), clear(month) }`), `frontend/src/features/dashboard/board/widgets.jsx`, `DashboardPage.jsx`
- Create: `frontend/src/features/dashboard/useBudget.js`, `BudgetDraftContext.jsx`, `BudgetCard.jsx`, `budget.css`

**Interfaces:**
- Consumes: Task 1 API, Task 2 `committedPaise`, `budgetRatio`, `stepFor`.
- Produces: `useBudgetMonths()` → query of the last 6 months (demo: sessionStorage key `kym-demo-budget`, same shape); `useSaveBudget()`; `BudgetDraftProvider` and `useBudgetDraft() → { draftPaise: number|null, setDraftPaise }`; `useBudgetNumbers() → { budgetPaise, source, spentPaise, earnedPaise, duePaise, committedPaise, ratio, step, loading, error }` (draft ?? saved; this month via `useSummary()`, `useBills()`).

- [ ] **Step 1: RED** — test account, Overview: no `.budget-card`; layout has no `budget`.
- [ ] **Step 2:** API + hooks + draft context (provider wraps the board and the header in `DashboardPage`; the provider clears the draft on unmount).
- [ ] **Step 3:** `BudgetCard`: header (`BUDGET · <MONTH YEAR>`, amount button, source chip "carried from <month>" / "this month only"); liquid bar (SVG: wave path translating 6 s linear; spent solid, due striped; level change via `transform: scaleX` 600 ms ease-out; ripple = a 500 ms opacity/scale pulse when `committedPaise` changes; over budget: overflow segment `--negative` + `+₹X over`); figures line; top 4 categories + Other from `dashboard/categories` (this month); 6-month history (hidden below h 3). Editor: range input (step 100000 paise, max per spec), number field, **Save** → choose *Every month from now* / *Just this month* → `useSaveBudget`; **Cancel**/Escape → draft null. Empty state with "Set a monthly budget". Skeleton, error + Retry. Register as widget `budget`.
- [ ] **Step 4: GREEN** — card shows at the top; set ₹40,000 every month → card reads 0–100% correctly; GET history shows it.
- [ ] **Step 5:** Effects off / reduced motion → 0 running animations in `.budget-card`; ripple fires once on a new expense.
- [ ] **Step 6:** Review Focus: drag the slider then Cancel → `useBudgetNumbers().budgetPaise` back to saved and the Rainy sky step back (checked again after Task 5); navigate away mid-drag and back → no draft. Hide amounts on → every ₹ in the card is inside `.num`.
- [ ] **Step 7:** Demo account: setting a budget works in the tab, no PUT sent. Lint, build; commit `feat(ui): budget card at the top of the Overview`.

### Task 5: Rainy sky as a budget gauge

**Files:**
- Create: `frontend/src/lib/sunShape.js` (move `R`, `RAY_IN`, `DISC`, `RAY_SET`, `moonLitPath` out of `SummerSky.jsx`), `frontend/src/features/mood/InkSun.jsx`, `frontend/src/features/dashboard/useWeather.js`
- Modify: `SummerSky.jsx` (import shapes), `RainySky.jsx`, `rain.css`, `board/Board.jsx` (rain on water only when step is rain/storm), `lib/sky.js` (`rainOnWater({ mood, effects, reducedMotion, step })`)
- Delete: `frontend/src/features/dashboard/useStorm.js`

**Interfaces:**
- Consumes: `useBudgetNumbers()`, `lateReasons`, `skyStep`.
- Produces: `useWeather() → 'sun' | 'cloud' | 'rain' | 'storm' | null` (null while loading/error → render the sun step with no storm).

- [ ] **Step 1: RED** — with a budget where committed is 30% the Rainy sky still shows rain (old behaviour).
- [ ] **Step 2:** Move sun shapes; SummerSky unchanged (re-run `sky-check.mjs` and its overlap check → 0).
- [ ] **Step 3:** `InkSun`: same disc and rays, `--sun-ink` outline (`--text`), outlined rays, pen hatching clipped to the disc (lower right, seeded, rows ≥ 4.5 px apart). Rainy group per step (classes `rainy-sky--sun|cloud|rain|storm`): sun = back cloud small behind, InkSun, front cloud over its lower left, small cloud left; cloud = sun scaled to 0.6 + opacity 0 while a huge back cloud (1.9 × s) scales in from 0.7; rain/storm = today's group. Transitions 1.2 s ease on transform/opacity; none when still.
- [ ] **Step 4: GREEN** — set budget so committed is 30% / 70% / 90% / 110% → sun / cloud / rain / storm, in dark and light (screenshots); a late bill with 30% → storm; dragging the slider walks through the steps live; Cancel returns (Review Focus 3).
- [ ] **Step 5:** Overlap check at 320/375/1280 with the long name, for each step → 0 hits; effects off → 0 animations; idle → no rAF; edit water: rain drops only on rain/storm.
- [ ] **Step 6:** Lint, build, `rain-check.mjs`, `budget-check.mjs`; commit `feat(ui): rainy sky follows the budget`.

### Task 6: Sunny clouds and docs

**Files:**
- Modify: `SummerSky.jsx`, `sky.css`, `docs/PRD.md`, `docs/DESIGN.md`, `docs/superpowers/specs/2026-12-05-rainy-sky-design.md` (pointer to the new spec)

- [ ] **Step 1: RED** — Sunny shows no clouds.
- [ ] **Step 2:** Two ink clouds (chalk/paper tokens, `inkCloud.js`) at 25% and 75% across the free area, tops at 45% of the sky height, width `min(body × 1.6, room / 3)`, none if under 28 px; drawn after the sun (sun passes behind); slow drift; same still/paused rules.
- [ ] **Step 3: GREEN** — screenshots at `?skyAt=` 09:00, 12:15, 17:00 and 22:00 IST (moon) in dark and light; overlap check 0 at 320/375/1280; `sky-check.mjs --water` passes.
- [ ] **Step 4:** Docs: PRD (F11 row → "Monthly budget (part of F11)" ✅ with remaining parts Later; as-built rows for the Budget card, Rainy steps, Sunny clouds; Overview screen row mentions the Budget card), DESIGN (`BudgetCard` component row; motion lines for Rainy steps and Sunny clouds; budget bar animation).
- [ ] **Step 5:** Backend `npm test` + lint, frontend lint + build; commit `feat(ui): ink clouds in the summer sky` and `docs: monthly budget and budget weather`.
