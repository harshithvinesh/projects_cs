# Monthly budget and budget weather (design)

Status: draft, waiting for the owner's approval · Date: 2026-12-05 · Builds on: `2026-12-05-rainy-sky-design.md`, `2026-12-05-summer-sky-design.md`, `2026-12-04-editable-overview-design.md` (F29), F18 bills. Brings forward part of F11 (budgets, "Later" in the PRD).

## Why
The owner wants one place at the top of the Overview that answers "how am I doing against my budget this month?", and wants the Rainy sky to say the same thing at a glance: the closer spending gets to the budget, the worse the weather. The card and the sky must agree and react the moment something changes (an expense added, a bill paid, the budget dragged).

## Decided with the owner
- **Sunny mood:** keeps the flat sun as it is (moving with India time, moon at night), now with **ink clouds** around it (demo A).
- **Rainy mood becomes a budget gauge** in four steps: **ink sun** (calm; demo B) → **a huge cloud replaces the sun** (budget getting close) → **rain** (dangerously close) → **thunderstorm** (over budget).
- **A Budget card** at the **top** of the Overview: full width, right under the filters, above Earned / Spent / Saved. It brings spent, earned, costs and EMIs together, is interactive, and reacts with animation.
- **One total budget** for the month (not per category; per-category limits can come later).
- **Both A and B:** a budget that carries on month to month until changed (A), **and** each month keeps its own budget as history, with the option to set a different amount for one month (B).

## Calls I made (owner can correct)
1. **Steps** (percentage = committed ÷ budget): under 60% **sun**; 60% to under 80% **cloud**; 80% to 100% **rain**; over 100% **storm**. Exactly 100% is rain, not storm.
2. **"Committed" = spent this month + bills still unpaid and due by the end of this month** (including any already late). Rent due next week is money already spoken for, so the sky warns before it's paid. The card shows both numbers separately.
3. **The storm's other two rules stay:** a bill past due, or a session unpaid over 7 days, still brings the storm whatever the budget says. The old "spent more than earned" rule is replaced by the budget once one is set.
4. **No budget set:** the gauge falls back to *spent ÷ earned this month* (same steps), so the Rainy sky still means something; the card shows an empty state with "Set a monthly budget". No earnings and no budget → sun (plus the two late rules).
5. **EMIs:** loans/EMIs (F32) don't exist yet. Until they do, **"Fixed costs" = the account's monthly repeating bills** (rent, recharge, an EMI added as a bill). F32 later feeds the same line.
6. **Rainy has no clock:** the ink sun shows day and night (as the rain did). Only Sunny has day/night.
7. **Sunny's clouds don't react to money.** Sunny stays a happy sky; the gauge is the Rainy mood's job. Other moods unchanged.
8. **Past months stay editable** (last 24 months to 12 months ahead), so the owner can fix a month they forgot.

## What the owner sees

### Budget card (Overview widget `budget`, top of the board)
```
BUDGET · DECEMBER 2026                      ₹40,000 ✎    [ every month ▾ ]
≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈▒▒▒▒░░░░░░░░░░░░   74% · ₹10,600 left
Spent ₹26,400 · Bills still due ₹3,000 · Earned ₹62,000 · Fixed costs ₹18,000
Food ▇▇▇ 6.2K   Rent ▇▇▇▇▇ 15K   Travel ▇ 2.1K   Other ▇ 3.1K
JUL ▮ AUG ▮ SEP ▮ OCT ▮ NOV ▮ DEC ▮   (spent vs that month's budget)
```
- **Liquid bar:** the bar fills like water (a wavy top edge drifting slowly, in the mood `--tint`); the solid part is spent, a lighter striped part is bills still due. When the numbers change, the level rises or falls smoothly and a ripple runs across it. Over budget the overflow part turns `--negative` and the bar shows `+₹3,200 over`. With effects off or reduced motion: a still bar, no wave or ripple.
- **Edit the budget:** tapping the amount opens an inline editor with a slider (₹1,000 steps, up to 2× the larger of this budget and this month's earnings, or ₹1,00,000 if both are 0) and a number field. **While dragging, the bar, "left", and the Rainy sky update live** (a draft, not saved). **Save** asks *Every month from now* (A) or *Just this month* (B); **Cancel** reverts.
- **Figures line:** Spent, Bills still due, Earned, Fixed costs; every amount is a `.num` (blurred by "hide amounts").
- **Categories:** this month's top 4 categories plus "Other", as small proportional bars.
- **History:** last 6 months, each a small bar of spent against that month's budget (a mark where the budget was); hidden when the card is too short.
- **States:** loading skeleton; error with Retry; empty ("Set a monthly budget to see how the month is going" + button). Demo account: works in the tab only (like the layout), never saved.
- **Size:** default 12 × 3 on desktop (min 6 × 2); first in the phone/tablet stack. At h 2 the categories and history rows hide.

### Rainy sky
| Step | Look |
|---|---|
| Sun | Ink sun (demo B: flat yellow disc with an ink outline, outlined rays that breathe, pen hatching on its lower right), a small chalk cloud behind it, one in front of its lower left, one small one to the left |
| Cloud | The sun slips behind a **huge chalk cloud** that grows in; the two front clouds stay; no rain |
| Rain | The current chalk group with drizzle |
| Storm | The current storm (more, slanted rain; the red bolt flashing) |
- Moving between steps animates (about 1.2 s: the sun sinks and fades as the big cloud grows, rain fades in or out). With effects off or reduced motion the step just switches. Same free-area rules as now; never behind text.

### Sunny sky
- Flat sun unchanged; **two chalk/paper clouds** placed in the free area (one about a quarter of the way across, one about three quarters), drawn in front of the sun's path so the sun passes behind them. No rain, no reaction to money.

## Data
- New table **`Budget`**: `id`, `userId` (cascade), `month` (`'YYYY-MM'`, the Asia/Kolkata month), `amountPaise` (Int, 100 to 1,000,000,000), `oneOff` (Boolean, default false), timestamps; `@@unique([userId, month])`.
- **Budget for month m:** the row for m if there is one; otherwise the latest earlier row with `oneOff = false`; otherwise none.
  - "Every month from now" = upsert m with `oneOff = false` (later months inherit it; earlier months keep theirs).
  - "Just this month" = upsert m with `oneOff = true` (later months skip it and inherit the earlier amount).
  - Clearing = delete m's row (m then inherits again).
- Nothing new on `User`. Deleting the account removes budgets by cascade; CSV export gets a `budgets.csv`.

## API (`backend/src/modules/budgets/`)
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/budgets` | `from`, `to` (`YYYY-MM`, at most 24 months apart; default: the last 6 months to this month) | `[{ month, amountPaise \| null, source: 'set' \| 'carried' \| 'none', oneOff }]`, one per month |
| PUT | `/api/budgets/:month` | `{ amountPaise, oneOff }` | the month's entry |
| DELETE | `/api/budgets/:month` | — | 204 |
- zod on every route; `:month` must be within the last 24 months to 12 months ahead; every query by `userId`; another user's data is never visible (budgets are keyed by user + month, so there's no record id to guess). Demo account: writes return 403 like the layout's; the frontend keeps the demo's budget in the tab.

## Frontend
- `src/api/budgets.js`; `useBudget(month)` / `useBudgetHistory()` / `useSaveBudget()` (TanStack Query; saving invalidates both).
- `src/lib/budget.js` (pure, Node-checkable):
  - `committedPaise({ spentPaise, bills, now })`: spent + bills that are unpaid by the Due & owed card's rule (`!settled && !paidRecently`) with `dueDate` on or before the end of this IST month.
  - `budgetStep({ budgetPaise, committedPaise, earnedPaise, spentPaise })` → `'sun' | 'cloud' | 'rain' | 'storm'` using calls 1 and 4.
  - `skyStep({ step, lateBill, lateClient })` → the step, raised to `'storm'` by either late rule.
- `src/features/dashboard/BudgetCard.jsx` (+ `budget.css`), registered as widget `budget` in `widgets.jsx`, `SIZES`, `WIDGET_IDS` (frontend and `dashboard.schema.js`).
- **Draft for live preview:** a small `BudgetDraftContext` in `DashboardPage`; the card writes the draft while editing; `useWeather()` (replaces `useStorm()`) reads draft ?? saved budget, so the sky follows the slider.
- **Layout:** layouts move to `v: 2`. `DEFAULT_LAYOUT` gets `budget` at `y: 0`, everything else one row block lower. `repair()` turns any saved `v: 1` layout into `v: 2` by inserting `budget` at the top (pushing cards down) once; after that, if the owner removes it, it stays removed. The backend layout schema accepts `v: 2` and the new id.
- **Rainy sky:** `RainySky` takes the step; the sun step adds an `InkSun` (the summer sun's disc and rays with ink outline and hatching, from `SummerSky.jsx` shapes moved to a shared module); the cloud step adds the huge cloud. Transitions are CSS (transform/opacity only).
- **Sunny sky:** `SummerSky` adds two ink clouds (`inkCloud.js`), placed from the same free-area measure.
- **Edit water:** unchanged (rain drops only when the Rainy step is rain or storm).

## Approaches (decided)
1. **Budget saved on the account only** (A): simplest, but no history, and changing it would rewrite how past months look.
2. **A budget row per month** (B): history and one-off months, but every month would need setting.
3. **Rows per month that carry forward (chosen; the owner asked for both A and B):** one table gives both: set it once and it carries on; set one month differently and history stays true.
- Server-computed weather step was rejected: the sky would lag a refetch behind every change and couldn't follow the slider.

## Goals / non-goals / anti-goals
- Goals: one total monthly budget with history; a lively, honest Budget card at the top; the Rainy sky's four steps agreeing with the card, live.
- Non-goals: per-category budgets, notifications (F27), loans/EMIs (F32), budget alerts by email, changing Sunny/Classic/other moods beyond Sunny's clouds.
- Anti-goals: the sky disagreeing with the card; a storm the owner can't explain; amounts shown when "hide amounts" is on; any motion with effects off or reduced motion; anything over the welcome text; AI or server work on page load beyond the existing queries plus one small budgets query.

## Tests
- Backend (Supertest): GET default range; PUT every-month then later months inherit; PUT one-off then the next month skips it; DELETE re-inherits; validation (bad month, out of range, amount 0 or too big); another user's budgets never appear; demo writes 403; account deletion removes budgets; export includes them.
- `lib/budget.js` Node check: each step's boundary (59.99 / 60 / 79.99 / 80 / 100 / 100.01%); committed includes only this month's unpaid bills; no budget → earned fallback; late rules raise to storm.
- Layout: v1 → v2 inserts `budget` once at the top; removing it in v2 stays removed; backend accepts v2.
- Browser: card states (empty, loading, error, over budget); dragging the slider moves the bar and the Rainy sky live, Cancel reverts; Save every-month vs this-month; each of the four sky steps in dark and light; step transitions; still with effects off; no overlap with text at 320/375/1280 px; hide amounts blurs the card; Sunny shows clouds and the sun passes behind them; demo account keeps the budget in the tab only.
- `npm test`, lint (backend), lint + build (frontend).

## Where it's built
On a new branch cut from `feat/rainy-sky` (the ink clouds live there and it isn't merged yet), so the two can be merged in order.

## Docs to update with the build
PRD (F11 partly brought forward as "Monthly budget", as-built rows for the card and the sky steps, screens table), DESIGN (Budget card component, motion lines for Rainy steps and Sunny clouds), DATABASE (`Budget`), API (`/api/budgets`), ARCHITECTURE only if a new env var appears (none expected).
