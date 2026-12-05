# Autumn Analytics Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Autumn-only `/analytics` page ("Your year") with the pressed-leaf notebook and year charts, fed by one new endpoint `GET /api/dashboard/year`.

**Architecture:** The backend aggregates a whole Indian financial year in `dashboard.service.js` (`yearOverview`) behind a zod-validated route. The frontend gets pure helpers in `src/lib/analytics.js`, a React Query hook, and `features/analytics/` components; the nav item and route exist only when `useMood().mood === 'AUTUMN'`.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, zod, Vitest + Supertest (backend); React 19, React Router, TanStack Query, plain SVG + CSS (frontend). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-autumn-analytics-design.md` (demo: `docs/design/mood-demos/analytics-year.html`)

## Global Constraints

- Every query filters by `userId`; another user's records never appear (AGENTS.md).
- Money is integer paise in the API; convert only in the UI with `src/lib/money.js` (`formatINR`, `formatINRCompact`).
- Months, weekdays and hours are India time (IST, UTC+5:30); use `backend/src/lib/dates.js` helpers.
- `fy` = April start year; default current FY; allowed 2000 up to the current FY, else 400 `VALIDATION_ERROR` via the `validate` middleware.
- Only on the Autumn mood: nav item "Analytics" after Clients; elsewhere `/analytics` redirects to `/`.
- Leaf: coloured in from the stem up with `--tint`, full at 40% kept; kept < 0 (or earned 0 and spent > 0): dry, cracked brown; earned 0 and spent 0: empty slot "—". Never red for a good month.
- Exact copy: "Your *year,* so far"; month lines "You spent more than you earned this month." / "One of your best months for keeping money." (≥ 25%) / "A thin month: most of what came in went out." (< 10%) / "A steady month."; this month adds "This leaf is pressed into the page on 1 <next month>."; client note at ≥ 35%: "<Name> brings in N% of what you earn. Worth keeping in mind if they slow down."; empty FY: "Your first leaf appears at the end of this month."
- Hide amounts (F25) applies to every ₹ figure; effects off / reduced motion stop the swing and shiver.
- Ask before adding a dependency (the frontend has no test runner; pure frontend helpers are checked with a Node script, as for `classicWindow.js` and `nightOwl.js`).
- Commits: conventional, end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; work on a branch, not `main`.

## Review Focus

1. **Current FY mid-year:** "same months last FY" must stop at the current month, not compare 9 months against 12 (pinned by `yearRange` tests in Task 1).
2. **A month with income but no expenses, or expenses but no income:** 100% kept leaf vs dry leaf; never NaN or Infinity (Task 2 `leafFor` checks).
3. **Expenses at IST month and slot edges** (e.g. 31 Mar 23:50 IST, 04:00 IST): land in the right month and 4-hour slot (Task 1 heat and month tests).
4. **Switching away from Autumn while on `/analytics`:** the page redirects and the nav item disappears without a reload (Task 3 manual check).
5. **Paid session with TDS and an unlinked income:** client earnings use the received amount (fee − TDS), and the unlinked income goes to "Other income" (Task 1 test).

---

### Task 1: `GET /api/dashboard/year`

**Files:**
- Modify: `backend/src/lib/dates.js` (add `currentFyStart`, `yearRange`), `backend/src/modules/dashboard/dashboard.service.js` (add `yearOverview`), `backend/src/modules/dashboard/dashboard.routes.js` (route + `yearQuery`)
- Test: `backend/src/modules/dashboard/year.test.js`

**Interfaces:**
- Produces: `currentFyStart(now = new Date()) -> number`; `yearRange(fy: number, now = new Date()) -> { from: Date, to: Date, compareTo: Date, monthsIn: number }` where `compareTo` = start of the IST month after `now` for the current FY, else `to`; `monthsIn` = months from April up to and including the current month (12 for a past FY).
- Produces: `yearOverview(userId, { fy }) -> { fy, from, to, monthsIn, clients, consultations, months, totals, categories, clientEarnings, otherIncomePaise, heat, tdsPaise }` exactly as in the spec's "Data" block; `months` always 12 rows `'YYYY-MM'` April→March; `heat[weekday 0=Mon][slot 0..5]` in paise; `categories` top 5 by `spentPaise` with `lastYearPaise` over `[from − 1 year, compareTo − 1 year)` (0 when none); `topCategory` null for a month with no expenses; uncategorised expenses are named "Uncategorized" (as `topCategories` does).
- Route: `GET /api/dashboard/year?fy=` → `{ data: <yearOverview> }`.

- [ ] **Step 1: Write the failing tests** in `year.test.js`, using the `dashboard.test.js` setup (`resetDb`, `signup`, clients with `tdsRateBp`, `/api/consultations`, `/api/transactions`). Seed **FY 2025** (Apr 2025–Mar 2026, all in the past) for `me`, FY 2024 rows for the comparison, and one expense for `other`:

```js
const ist = (s) => new Date(`${s}+05:30`).toISOString();
// me, FY 2025: client Ravi tdsRateBp 1000; PAID session 2025-05-10T11:00 fee 1_000_000 (TDS 100_000 → income 900_000)
// INCOME 'Refund from friend' 2025-05-12T10:00 200_000 (no session)
// EXPENSE Rent 2025-05-01T09:00 300_000; Food 2025-06-07T21:30 (a Saturday) 50_000;
// EXPENSE Food 2026-03-31T23:50 40_000 (last minute of the FY); EXPENSE Food 2025-04-01T04:00 10_000
// me, FY 2024: EXPENSE Food 2024-06-10T12:00 25_000
// other: EXPENSE 2025-05-01T09:00 999_999
it('returns 12 April–March months with earned, spent and the top category', ...)
  // months.length 12; months[0].month '2025-04', months[11].month '2026-03'
  // months[1] (May): earnedPaise 1_100_000, spentPaise 300_000, topCategory { name: 'Rent', spentPaise: 300_000 }
  // months[11] (Mar): spentPaise 40_000; months[3] (Jul): topCategory null
it('totals the year and counts clients and sessions', ...)
  // totals { earnedPaise 1_100_000, spentPaise 400_000, savedPaise 700_000 }; clients 1; consultations 1; monthsIn 12; tdsPaise 100_000
it('compares categories with the same months of the previous FY', ...)
  // categories[0] { name 'Rent', spentPaise 300_000, lastYearPaise 0 }; Food { spentPaise 100_000, lastYearPaise 25_000 }
it('splits client earnings after TDS from other income', ...)
  // clientEarnings [{ name 'Ravi', earnedPaise 900_000 }]; otherIncomePaise 200_000
it('buckets expenses by IST weekday and 4-hour slot', ...)
  // heat[5][5] includes 50_000 (Sat 21:30); heat[1][1] === 10_000 (Tue 1 Apr 2025 04:00 → slot 4–8)
it("never includes another user's records", ...)  // no figure anywhere equals or includes 999_999
it('rejects a year before 2000, after the current FY, or not a number', ...)  // fy=1999, fy=<currentFyStart()+1>, fy=abc → 400
it('defaults to the current FY', ...)  // no fy → data.fy === currentFyStart()
describe('yearRange', ...)
  // yearRange(2026, ist('2026-12-06T12:00')) → from = istMonthStart(2026,4), to = istMonthStart(2027,4), compareTo = istMonthStart(2027,1), monthsIn 9
  // yearRange(2025, ist('2026-12-06T12:00')) → compareTo === to, monthsIn 12
  // currentFyStart(new Date(ist('2027-03-31T23:59'))) === 2026; currentFyStart(new Date(ist('2027-04-01T00:00'))) === 2027
```

- [ ] **Step 2: Run to watch them fail** — `cd backend && npm test -- year` (start the test DB first with `npm run db:test` if it isn't running). Expected: FAIL (404 on the route, `yearRange` not a function).
- [ ] **Step 3: Implement** `currentFyStart` and `yearRange` in `dates.js` (export them), `yearOverview` in `dashboard.service.js`, and the route with `const yearQuery = z.object({ fy: z.coerce.number().int().min(2000).optional() }).refine((q) => q.fy === undefined || q.fy <= currentFyStart(), 'That financial year has not started yet')`. Aggregate in JS from at most four queries in `Promise.all`: this FY's INCOME/EXPENSE transactions (`select: date, type, amountPaise, categoryId, consultation: { select: { clientId } }`), last FY's expense `groupBy categoryId` over the compare range, non-cancelled consultations (`clientId`), and `tdsTotals(userId, { from, to })`. Then fetch category and client names for the ids found. Weekday and hour come from the date shifted by `IST_OFFSET_MS` (`getUTCDay()` with Sunday → 6, `Math.floor(getUTCHours() / 4)`).
- [ ] **Step 4: Run** `npm test -- year` → PASS; then `npm test` and `npm run lint` in `backend/` → all pass.
- [ ] **Step 5: Commit** — `feat(dashboard): year overview for the financial year`.

### Task 2: Pure helpers for the page

**Files:**
- Create: `frontend/src/lib/analytics.js`
- Test: `<scratchpad>/analytics-check.mjs` (Node `assert`, imports the file by absolute path; not committed, like `owl-check.mjs`)

**Interfaces:**
- Consumes: the Task 1 response shape.
- Produces:
  - `MONTH_ORDER` = `['APR', …, 'MAR']`; `TREES` = `['maple', 'ginkgo', 'oak', 'birch']`
  - `keptPct(earnedPaise, spentPaise) -> number | null` — null when both 0; −100 when earned 0 and spent > 0; else `Math.round((earned − spent) / earned × 100)`
  - `leafFor(month, { index, currentIndex }) -> { state: 'pressed' | 'hanging' | 'future' | 'empty', look: 'leaf' | 'dry' | null, pct: number | null, fill: number, tree: string }` — `index > currentIndex` → future; `pct === null` → empty (or hanging with look null for the current month); `fill = clamp(pct, 0, 40) / 40`; `look = pct < 0 ? 'dry' : 'leaf'`; `tree = TREES[index % 4]`. `currentIndex` is 0–11 for this FY and 11 for a past FY (then index 11 is pressed, not hanging, so pass `currentIndex: 12` for a past FY).
  - `monthLine(pct, { isCurrent, nextMonthName }) -> string` — the four lines from Global Constraints, plus the pressed sentence when current.
  - `bestMonth(months) -> { index, pct } | null` — highest `keptPct` among months with a value.
  - `clientRows(clientEarnings, otherIncomePaise, totalEarnedPaise) -> { rows: [{ name, paise, share }], note: string | null }` — top 5 clients, then one "N others" row if more, then "Other income" if > 0; `note` per the ≥ 35% rule.
  - `heatInsight(heat) -> string | null` — "Most of your spending lands on <Saturday> <evenings>." using slot names `['late nights', 'early mornings', 'mornings', 'afternoons', 'evenings', 'nights']`; null when all zero.

- [ ] **Step 1: Write the failing check script** with these assertions:

```js
assert.equal(keptPct(0, 0), null); assert.equal(keptPct(0, 500), -100); assert.equal(keptPct(100_000, 82_000), 18); assert.equal(keptPct(100_000, 0), 100);
assert.deepEqual(leafFor({ earnedPaise: 100_000, spentPaise: 50_000 }, { index: 0, currentIndex: 8 }), { state: 'pressed', look: 'leaf', pct: 50, fill: 1, tree: 'maple' });
assert.equal(leafFor({ earnedPaise: 100_000, spentPaise: 90_000 }, { index: 1, currentIndex: 8 }).fill, 0.25);
assert.equal(leafFor({ earnedPaise: 40_000, spentPaise: 43_000 }, { index: 3, currentIndex: 8 }).look, 'dry');
assert.equal(leafFor({ earnedPaise: 0, spentPaise: 0 }, { index: 2, currentIndex: 8 }).state, 'empty');
assert.equal(leafFor({ earnedPaise: 39_000, spentPaise: 31_590 }, { index: 8, currentIndex: 8 }).state, 'hanging');
assert.equal(leafFor({ earnedPaise: 0, spentPaise: 0 }, { index: 9, currentIndex: 8 }).state, 'future');
assert.equal(leafFor({ earnedPaise: 1, spentPaise: 0 }, { index: 11, currentIndex: 12 }).state, 'pressed');
assert.equal(monthLine(-6, { isCurrent: false }), 'You spent more than you earned this month.');
assert.equal(monthLine(25, { isCurrent: false }), 'One of your best months for keeping money.');
assert.equal(monthLine(9, { isCurrent: false }), 'A thin month: most of what came in went out.');
assert.equal(monthLine(19, { isCurrent: true, nextMonthName: 'January' }), 'A steady month. This leaf is pressed into the page on 1 January.');
assert.deepEqual(bestMonth([{ earnedPaise: 10, spentPaise: 9 }, { earnedPaise: 10, spentPaise: 2 }, { earnedPaise: 0, spentPaise: 0 }]), { index: 1, pct: 80 });
const c = clientRows([{ name: 'Ravi', earnedPaise: 210 }, { name: 'Meera', earnedPaise: 120 }, ...['A','B','C','D'].map((name) => ({ name, earnedPaise: 10 }))], 50, 420);
assert.deepEqual(c.rows.map((r) => r.name), ['Ravi', 'Meera', 'A', 'B', 'C', '1 other', 'Other income']);
assert.equal(c.note, 'Ravi brings in 50% of what you earn. Worth keeping in mind if they slow down.');
assert.equal(clientRows([{ name: 'Ravi', earnedPaise: 30 }], 70, 100).note, null);
const heat = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0, 0]); heat[5][4] = 900;
assert.equal(heatInsight(heat), 'Most of your spending lands on Saturday evenings.');
assert.equal(heatInsight(Array.from({ length: 7 }, () => [0, 0, 0, 0, 0, 0])), null);
```

- [ ] **Step 2: Run** `node <scratchpad>/analytics-check.mjs` → FAIL (module not found).
- [ ] **Step 3: Implement** `frontend/src/lib/analytics.js` (pure, no imports from React or Vite).
- [ ] **Step 4: Run** the check → "analytics-check: all passed"; `npm run lint` in `frontend/` → clean.
- [ ] **Step 5: Commit** — `feat(analytics): leaf and year helpers`.

### Task 3: Route, nav and data hook (Autumn only)

**Files:**
- Modify: `frontend/src/api/index.js` (`dashboardApi.year: (fy) => get('/dashboard/year', fy ? { fy } : {})`), `frontend/src/features/dashboard/useDashboard.js` (`useYear(fy)`, query key `[...keys.dashboard, 'year', fy ?? 'current']`), `frontend/src/components/layout/AppShell.jsx` (add `{ to: '/analytics', label: 'Analytics' }` after Clients in top bar and tab bar only when `useMood().mood === 'AUTUMN'`; pick a lucide icon matching the tab bar's other items), `frontend/src/app/App.jsx` (`<Route path="analytics" element={<AutumnOnly><AnalyticsPage /></AutumnOnly>} />`)
- Create: `frontend/src/features/analytics/AnalyticsPage.jsx` (shell for now: header, This FY / Last FY switch, `useYear`, loading/error states), `frontend/src/features/analytics/AutumnOnly.jsx` (`<Navigate to="/" replace />` unless mood is AUTUMN; renders nothing while the mood is still unknown)

**Interfaces:**
- Consumes: Task 1 route.
- Produces: `useYear(fy?: number)` returning the React Query result whose `data` is the Task 1 object; `AnalyticsPage` holds `fy` state (`undefined` = current, `currentFy - 1` = last) and passes `data` down.

- [ ] **Step 1: Implement** the files above. Header copy from Global Constraints; the sub-line "April to March · N months in · C clients · S sessions" from `monthsIn`, `clients`, `consultations`.
- [ ] **Step 2: Verify** — `npm run lint` and `npm run build` in `frontend/` pass. In the running app (test account `sky-…@example.test` only, checked with `/api/auth/me` first): on Autumn the Analytics item shows and the page loads one `/api/dashboard/year` request; switch to Sunny in Settings → the item disappears and visiting `/analytics` lands on `/`; Last FY sends `fy=<current−1>`.
- [ ] **Step 3: Commit** — `feat(analytics): autumn-only analytics route and nav`.

### Task 4: The page sections

**Files:**
- Create in `frontend/src/features/analytics/`: `PressedLeaves.jsx` (notebook SVG + legend; leaf shapes from the demo's `SHAPES`), `MonthPanel.jsx`, `YearStats.jsx`, `YearBars.jsx`, `WhereItWent.jsx`, `ClientEarnings.jsx`, `YearHeat.jsx`, `YearTds.jsx`, `analytics.css`
- Modify: `AnalyticsPage.jsx` (compose them in the spec's order; `selected` month index state, default `currentIndex` or 11 for Last FY)

**Interfaces:**
- Consumes: Task 2 helpers (`leafFor`, `monthLine`, `bestMonth`, `clientRows`, `heatInsight`, `keptPct`), Task 3 `data`, `useMood().effects`, `formatINR` / `formatINRCompact`, the Overview's Hide amounts treatment (copy how `StatWidgets.jsx` hides figures), the TDS portal URL from `TdsCard.jsx`.
- Produces: nothing used elsewhere.

- [ ] **Step 1: Build `PressedLeaves`** from the demo (`analytics-year.html`): 6 × 2 slots, 4 × 3 when its box is narrower than 520 px (measure with a `ResizeObserver`), leaves as `<g role="button" tabIndex={0}>` with `aria-label="<Month>: kept N%"`, Enter/Space and click call `onSelect(index)`; hanging leaf swings, pressed leaves shiver on hover, both off when `!effects` or reduced motion. Unique clip-path ids via `useId`.
- [ ] **Step 2: Build the other sections** to the spec (§2.panel – §8) and `analytics.css` using the app tokens (`--surface`, `--border`, `--tint`, `--negative`, fonts) and the Overview card radius; brown for dry leaves as a CSS variable with a light-theme value.
- [ ] **Step 3: Verify in the app** (test account, Autumn mood, a few made-up expenses and a paid session across months via the API): each leaf's % matches the bars' line; tapping a leaf or pressing Enter updates the panel; Last FY shows all 12 pressed (or empty) slots; Hide amounts blurs every ₹; effects off stops the swing; dark, light and 390 px width look like the demo; a brand-new account shows empty slots and "Your first leaf appears at the end of this month."; no console errors. `npm run lint` and `npm run build` pass.
- [ ] **Step 4: Commit** — `feat(analytics): pressed-leaf notebook and year charts`.

### Task 5: Docs

**Files:**
- Modify: `docs/PRD.md` (As built row "Analytics page (F30, Autumn)"; §7 Screens row "Analytics (Autumn only)"; F30 row mentions the Autumn page and spec), `docs/API.md` (endpoint row for `GET /api/dashboard/year` with query, response and errors), `docs/DESIGN.md` (sitemap/screens and an "Analytics page (Autumn only)" paragraph with the leaf rules)

- [ ] **Step 1: Update the three docs** to match what shipped (Runway dropped, Best month instead).
- [ ] **Step 2: Final check** — `npm test` and `npm run lint` in `backend/`, `npm run lint` and `npm run build` in `frontend/`, the Task 2 check script: all pass.
- [ ] **Step 3: Commit** — `docs: autumn analytics page`.
