# Editable Overview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each account arrange its own Overview (move, resize, add, remove widgets), saved on the account, with the intro-water effect in edit mode.

**Architecture:** The layout is a small JSON value on `User.dashboardLayout`, read and written through `/api/dashboard/layout`. The frontend gets a hand-written 12-column board engine: pure layout functions in `board/layout.js`, React components in `board/`, and a canvas water effect in `board/water.js`, mounted only in edit mode. Existing card components become widget bodies through a registry.

**Tech Stack:** React 19, TanStack Query, plain CSS tokens · Express 5, zod, Prisma 6, PostgreSQL 16 · Vitest + Supertest.

**Spec:** `docs/superpowers/specs/2026-12-04-editable-overview-design.md` (read it with this plan). Water reference implementation: `.superpowers/brainstorm/26773-1796329762/content/water-board-v3.html` (local only, not in git).

## Global Constraints

- Follow `docs/AGENTS.md`: every query on user data includes `userId`; every route validated with zod through `validate`; errors as `AppError(code, status, message)`; money stays integer paise; no new dependencies.
- Widget ids, everywhere (backend and frontend must match): `earned, spent, saved, bars, heat, dues, todo, latest, recent, topcats, yoy`.
- Layout shape v1: `{ v: 1, desktop: [{ id, x, y, w, h }], phone: string[] | null }`. Grid: 12 columns, 74 px rows, 12 px gaps.
- Limits: `desktop` 0–30 items; `0 ≤ x`, `1 ≤ w ≤ 12`, `x + w ≤ 12`, `0 ≤ y ≤ 500`, `1 ≤ h ≤ 12`; no duplicate ids; `phone` (when not null) has exactly the ids in `desktop`.
- Full grid with drag + resize at **≥ 1100 px**; stacked order below: 2 columns 768–1099 px, 1 column < 768 px; no resizing there.
- Demo account (`isDemoEmail`): `PUT`/`DELETE` layout → `403 DEMO_READ_ONLY`; the frontend keeps the demo's layout in `sessionStorage` with the note *"This is the shared demo, so your layout resets when you close the tab."*
- Saving happens on **Done** only. Edit-mode buttons: **Done**, **Cancel**, **Reset to default**.
- Outside edit mode: no canvas, no animation loop, page looks as today.
- Water blue `rgb(109,160,214)`; `prefers-reduced-motion` → flat blue, no drops or simulation.
- Before each commit: `npm test` and `npm run lint` in `backend/` (when backend changed), `npm run lint` and `npm run build` in `frontend/`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A saved layout the frontend can't fully use** (an id it no longer knows, overlapping cards, sizes under a widget's minimum, `phone` out of sync) → shown repaired, never blank. Pinned by Task 3 checks `repair drops unknown ids…` and `repair settles overlaps`.
2. **Saving fails** (the free API is asleep for ~30 s, or offline) → the board stays in edit mode with the edits intact, an error and a retry; the saved layout is unchanged. Pinned by Task 5 browser step 6.
3. **Window crosses 1100 px while editing** (rotate a tablet, resize the browser) → edits made in either mode survive and save correctly. Pinned by Task 6 browser step 5.
4. **Every widget removed** → an empty board shows a hint to use *Edit layout* to add widgets, not a blank gap. Pinned by Task 3 check `remove all` and Task 5 browser step 5.
5. **Leaving the page with unsaved edits** (nav link while editing) → edits are discarded, nothing half-saved; returning shows the last saved layout. Pinned by Task 5 browser step 7.

---

### Task 1: Layout storage and API

**Files:**
- Modify: `backend/prisma/schema.prisma` (User: add `dashboardLayout Json?`)
- Create: `backend/prisma/migrations/20261204120000_dashboard_layout/migration.sql`
- Create: `backend/src/modules/dashboard/dashboard.schema.js`
- Modify: `backend/src/modules/dashboard/dashboard.service.js`, `dashboard.routes.js`
- Create: `backend/src/modules/dashboard/layout.test.js`
- Modify: `docs/API.md` (Dashboard section), `docs/DATABASE.md` (User table)

**Interfaces:**
- Produces: `GET /api/dashboard/layout` → `200 { data: layout | null }`; `PUT /api/dashboard/layout` (body = layout) → `200 { data: layout }`; `DELETE /api/dashboard/layout` → `204`. Errors: `400 VALIDATION_ERROR`, `401`, `403 DEMO_READ_ONLY`.
- Produces (backend): `dashboard.schema.js` exports `WIDGET_IDS`, `layoutBody`; service exports `getLayout(userId)`, `saveLayout(user, layout)`, `resetLayout(user)` where `user = req.user` (`{ id, email }`).

- [ ] **Step 1: Write the failing tests** in `layout.test.js` (pattern: `dashboard.test.js`, helpers `createApp, prisma, resetDb, signup` from `tests/helpers.js`):
  - `returns null when nothing is saved` → GET 200, `data === null`.
  - `saves and returns the layout` → PUT `{ v:1, desktop:[{id:'earned',x:0,y:0,w:4,h:2},{id:'bars',x:4,y:0,w:8,h:4}], phone:null }` → 200, same body; GET returns it.
  - `rejects bad layouts` → each 400 `VALIDATION_ERROR`: unknown id `'runway'`; duplicate `'earned'`; `{x:10,w:4}`; `h:13`; `v:2`; `phone:['earned']` when desktop has earned+bars; 31 items.
  - `keeps layouts per user` → me PUTs; other user's GET is `null`; other PUTs a different layout; me's GET unchanged.
  - `resets to default` → DELETE 204, then GET `null`.
  - `needs a login` → GET without cookie 401.
  - `demo account can't save` → signup `demo@example.com`; PUT and DELETE → 403 `DEMO_READ_ONLY`; GET → 200 `null`.
- [ ] **Step 2: Run** `cd backend && npm run db:test && npx vitest run src/modules/dashboard/layout.test.js` → FAIL (404s).
- [ ] **Step 3: Add the column and migration.** `migration.sql`: `ALTER TABLE "User" ADD COLUMN "dashboardLayout" JSONB;` Run `npx prisma generate`.
- [ ] **Step 4: Write `dashboard.schema.js`:** `WIDGET_IDS` as in Global Constraints; `layoutBody` = strict zod object per the limits, with `superRefine` for duplicates, `x + w ≤ 12` and the `phone` id-set match.
- [ ] **Step 5: Service + routes.** `saveLayout`/`resetLayout` throw `AppError('DEMO_READ_ONLY', 403, "The demo account's layout can't be saved.")` when `isDemoEmail(user.email)`; all three use `prisma.user` with `where: { id: user.id }` (`getLayout` selects only `dashboardLayout`). Routes: `GET /layout`, `PUT /layout` with `validate({ body: layoutBody })`, `DELETE /layout` → `res.status(204).end()`.
- [ ] **Step 6: Run** `npx vitest run src/modules/dashboard/layout.test.js` → PASS; then `npm test && npm run lint` → all pass.
- [ ] **Step 7: Docs.** API.md: the three endpoints with errors. DATABASE.md: `dashboardLayout Json?` on User, "null = default layout; removed with the account".
- [ ] **Step 8: Commit** `feat(dashboard): save each account's Overview layout`.

### Task 2: Top categories endpoint

**Files:**
- Modify: `backend/src/modules/dashboard/dashboard.service.js`, `dashboard.routes.js`, `dashboard.test.js`; `frontend/src/api/index.js`; `docs/API.md`

**Interfaces:**
- Produces: `GET /api/dashboard/categories?from&to&limit` (same `from`/`to` rules as `/summary`, default = current IST month; `limit` 1–10, default 5) → `{ data: [{ categoryId: string|null, name: string, spentPaise: number }] }`, largest first, `EXPENSE` only; `categoryId: null` → `name: 'Uncategorized'`.
- Produces (frontend): `dashboardApi.categories(params)`.

- [ ] **Step 1: Failing test** in `dashboard.test.js` `describe('dashboard')`: `top categories this month` → asserts the seeded expenses' categories in descending `spentPaise`, no income, and none of the `other` user's rows; `limit=1` returns one row; `from` without `to` → 400.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement `topCategories(userId, { from, to, limit })`** with `prisma.transaction.groupBy({ by: ['categoryId'], where: { userId, type: 'EXPENSE', date: { gte, lt } }, _sum: { amountPaise: true } })`, then names from `prisma.category.findMany({ where: { userId, id: { in } } })`. Reuse the summary's default-range helper.
- [ ] **Step 4: Run** `npm test && npm run lint` → PASS. Add `categories` to `dashboardApi`; API.md row.
- [ ] **Step 5: Commit** `feat(dashboard): top spending categories endpoint`.

### Task 3: Layout engine (pure functions)

**Files:**
- Create: `frontend/src/features/dashboard/board/layout.js`
- Create (not committed): `/private/tmp/claude-501/s/500123356316/scratchpad/layout-check.mjs`

**Interfaces:**
- Produces, from `layout.js`:
  - `COLS = 12`, `ROW_PX = 74`, `GAP_PX = 12`, `WIDE_MIN_PX = 1100`, `TWO_COL_MIN_PX = 768`
  - `WIDGET_IDS` (same list as backend), `SIZES: Record<id, { w, h, minW, minH }>` (values from spec §5.2)
  - `DEFAULT_LAYOUT` = `{ v:1, phone:null, desktop: [earned 0,0,4,2 · spent 4,0,4,2 · saved 8,0,4,2 · bars 0,2,5,4 · heat 5,2,4,4 · dues 9,2,3,7 · todo 0,6,9,3 · latest 0,9,4,4 · recent 4,9,8,4] }` (`topcats`, `yoy` start in the library)
  - `settle(desktop, movingId?) → desktop` — the prototype's `settle` (moving card keeps its spot; others float up, then get pushed down until nothing overlaps), returns new objects
  - `repair(raw) → layout` — never throws; non-object/wrong `v` → copy of `DEFAULT_LAYOUT`; drops unknown and duplicate ids; clamps to limits and raises to `minW/minH`; settles; `phone` filtered to known ids present in desktop, missing ones appended in reading order
  - `stackedOrder(layout) → id[]` — `phone` if set, else desktop sorted by `y` then `x`
  - `addWidget(layout, id)` — places at `{x:0,y:0}` with `SIZES[id]` default, settles, puts `id` first in `phone` (if set)
  - `removeWidget(layout, id)`, `placeWidget(layout, id, { x, y, w, h })` (clamps, settles), `moveInStack(layout, id, delta)` (sets `phone` from `stackedOrder` then swaps)
  - `missingWidgets(layout) → id[]` (library contents, in `WIDGET_IDS` order)

- [ ] **Step 1: Write the check script** (`node:assert`, imports `layout.js` by absolute path) with these cases:
  - `default is valid` → no overlaps in `DEFAULT_LAYOUT.desktop`, every `x + w ≤ 12`.
  - `repair drops unknown ids…` → `repair({v:1, desktop:[{id:'runway',x:0,y:0,w:4,h:2},{id:'earned',x:0,y:0,w:1,h:1},{id:'earned',x:4,y:0,w:4,h:2}], phone:['spent','earned']})` → desktop is one `earned` with `w:3,h:2`; `phone` = `['earned']`.
  - `repair settles overlaps` → two cards at the same spot end up stacked, no overlap.
  - `repair falls back` → `repair(null)`, `repair('x')`, `repair({v:2})` deep-equal `DEFAULT_LAYOUT`.
  - `add then remove` → `addWidget(DEFAULT_LAYOUT,'yoy')` puts `yoy` at `0,0` and pushes `earned` to `y:2`; `removeWidget` of it gives a layout whose ids match the default.
  - `remove all` → removing every id gives `desktop: []`, `stackedOrder` `[]`, `missingWidgets` = all 11.
  - `move in stack` → `moveInStack(DEFAULT_LAYOUT,'spent',-1)` → `stackedOrder` starts `['spent','earned',…]`.
  - `place clamps` → `placeWidget(…,'earned',{x:11,y:0,w:4,h:2})` → `x:8`.
- [ ] **Step 2: Run** `node /private/tmp/claude-501/s/500123356316/scratchpad/layout-check.mjs` → fails (module missing).
- [ ] **Step 3: Implement `layout.js`** (plain ES module, no React imports, so Node can load it).
- [ ] **Step 4: Run the check** → prints `all layout checks passed`; `npm run lint` passes.
- [ ] **Step 5: Commit** `feat(overview): grid layout engine for the editable board`.

### Task 4: Widget registry and the two new widgets

**Files:**
- Create: `frontend/src/features/dashboard/board/widgets.jsx`, `frontend/src/features/dashboard/TopCategoriesCard.jsx`, `frontend/src/features/dashboard/YearAgoCard.jsx`
- Modify: `frontend/src/features/dashboard/OverviewTop.jsx` (export `StatCard`, `Change`; drop the three stat cards from `OverviewTop`'s output), `useDashboard.js` (add `useTopCategories(params)`), `frontend/src/lib/dates.js` (add `periodBounds`, `yearEarlier`), `dashboard.css`

**Interfaces:**
- Consumes: `dashboardApi.categories` (Task 2); `SIZES` (Task 3).
- Produces: `WIDGETS: Record<id, { title: string, render: (ctx) => ReactNode }>` where `ctx = { summary, range, period, openQuickAdd }`.
- Produces: `periodBounds(period, now?) → { from: ISO, to: ISO }` (explicit bounds for `month` too); `yearEarlier({from,to}) → {from,to}` (both shifted one calendar year; for an FY this is the previous FY).

- [ ] **Step 1:** `OverviewTop` keeps the welcome block only; `StatCard`/`Change` become named exports; `widgets.jsx` renders `earned`/`spent`/`saved` with them exactly as today (same deltas, links, loading and error states).
- [ ] **Step 2:** `TopCategoriesCard({ range })` → top 5 with name, ₹ amount (`formatINR`) and a bar proportional to the largest; empty state "No spending in this period yet"; loading skeleton; error with retry. `YearAgoCard({ period })` → headline **spent** this period vs `yearEarlier(periodBounds(period))`, `% change` via `Change` (inverted), one line "Earned ₹X vs ₹Y".
- [ ] **Step 3:** every existing card fills its cell: `height: 100%`, inner list areas `overflow: auto` (To do, Due & owed, Recent purchases).
- [ ] **Step 4:** Temporary check: render all 11 widgets in a plain grid from `WIDGETS` on the Overview, log in locally as the seeded demo account, every widget shows data (or its empty state); then restore. `npm run lint && npm run build` pass.
- [ ] **Step 5: Commit** `feat(overview): widget registry, top categories and year-ago cards`.

### Task 5: Board on wide screens, saving, edit mode

**Files:**
- Create: `frontend/src/features/dashboard/board/Board.jsx`, `BoardCard.jsx`, `WidgetLibrary.jsx`, `useLayout.js`, `board.css`
- Modify: `frontend/src/features/dashboard/DashboardPage.jsx`, `frontend/src/api/client.js` (add `put`), `frontend/src/api/index.js` (`dashboardApi.layout`, `saveLayout`, `resetLayout`; key `[...keys.dashboard,'layout']`), `dashboard.css` (remove the old `.overview__grid` areas)

**Interfaces:**
- Consumes: everything from Tasks 3–4.
- Produces: `useLayout() → { layout, isPending, save(layout) → Promise, reset() → Promise, saving, error, isDemo }` (demo: reads/writes `sessionStorage['kym.overviewLayout']`, never calls PUT/DELETE; data passed through `repair`).
- Produces: `<Board layout editing onChange ctx />`, where `onChange(layout)` gets each new draft layout.

- [ ] **Step 1:** `useLayout` + API calls. Show `DEFAULT_LAYOUT` while the saved one loads.
- [ ] **Step 2:** `Board` (≥ 1100 px, measured with `ResizeObserver` on the board): absolutely positioned `BoardCard`s from `{x,y,w,h}` using `COLS/ROW_PX/GAP_PX`; board height = bottom row. Edit mode: drag (pointer capture) and resize from the bottom-right handle, dashed snap slot, `placeWidget` on every move, cards animate into place (`.28s cubic-bezier(.2,.8,.2,1)`, off under reduced motion); remove (×); content wrapper gets `inert` while editing. Empty board → hint "Nothing here yet. Use Edit layout to add widgets."
- [ ] **Step 3:** `WidgetLibrary` below the board in edit mode, lists `missingWidgets` with title and a one-line hint; clicking adds and scrolls to the card.
- [ ] **Step 4:** Keyboard + screen readers per spec §5.7: cards `tabIndex=0`, `role="group"`, `aria-label={title}`; arrows move one cell, Shift+arrows resize, Delete/Backspace removes, Escape cancels a drag; a polite live region announces e.g. "Spent moved to column 5, row 3".
- [ ] **Step 5:** `DashboardPage`: **Edit layout** button in the filters row; in edit mode **Cancel** (revert to the loaded layout), **Reset to default** (draft = `DEFAULT_LAYOUT`; saving it calls `reset()`), **Done** (`save(draft)`, spinner, stay in edit mode with `errorMessage` + retry on failure). Demo note shown in edit mode for the demo account.
- [ ] **Step 6: Browser check (localhost, seeded demo and a fresh local test account):** move, resize, remove, add, Done → reload shows the same layout; the second account still sees the default; with the API stopped, Done shows the error, edits stay, restarting the API and pressing retry saves (Review Focus 2); remove every widget → empty-state hint (Review Focus 4); the demo account's layout survives a reload but not a new tab.
- [ ] **Step 7: Browser check:** edit, then click *Transactions* in the nav, come back → last saved layout, not the draft (Review Focus 5). Keyboard-only: Tab to a card, move and resize with arrows, hear/see the live-region text.
- [ ] **Step 8:** `npm run lint && npm run build` pass. **Commit** `feat(overview): editable board saved to your account`.

### Task 6: Narrow screens (stacked order)

**Files:**
- Modify: `Board.jsx`, `BoardCard.jsx`, `board.css`

**Interfaces:**
- Consumes: `stackedOrder`, `moveInStack` (Task 3).

- [ ] **Step 1:** Below 1100 px, `Board` renders `stackedOrder(layout)` in a CSS grid: 2 columns from 768 px, 1 below; each card at its own height (`h * ROW_PX + (h-1) * GAP_PX`, min 200 px on one column); no resize handle.
- [ ] **Step 2:** Edit mode: drag a card up/down to reorder (drop target = nearest card centre) and ▲/▼ buttons calling `moveInStack`; remove and the library work as on wide screens.
- [ ] **Step 3:** Keyboard: arrows up/down reorder in this mode.
- [ ] **Step 4:** Browser check at 375 px and 900 px wide: reorder, remove, add, Done, reload → same order; the 1280 px layout is unchanged by reordering.
- [ ] **Step 5:** While editing, resize the window across 1100 px both ways, change something on each side, Done → both the grid and the stacked order keep their edits (Review Focus 3).
- [ ] **Step 6:** `npm run lint && npm run build` pass. **Commit** `feat(overview): reorder widgets on phones and tablets`.

### Task 7: Water effect

**Files:**
- Create: `frontend/src/features/dashboard/board/water.js`
- Modify: `Board.jsx`, `BoardCard.jsx`, `board.css`

**Interfaces:**
- Produces: `createWaterFx() → { attach(cardEl) → CardWater, destroy() }` (owns the page-wide drop overlay canvas and the single rAF loop); `CardWater = { enter(x, y), leave(x, y, withDrop = true), move(x, y), endMove(), stir(x, y), destroy() }`, with the behaviour, timings and constants of `water-board-v3.html` (`CELL 5`, `DAMP .985`, fall 220 ms/70 px, flood 0.55 s, retract 0.42 s, chase 650 ms, wet text class).

- [ ] **Step 1:** Port the prototype's water code into `water.js` behind the interfaces above, keeping the prototype's constants; `prefers-reduced-motion` path = flat blue. Read the water colour from one constant shared with `LogoLoader.jsx`'s `WATER`.
- [ ] **Step 2:** `Board` creates one `createWaterFx()` when editing starts and destroys it when editing ends (so nothing runs outside edit mode). `BoardCard` attaches its card and wires mouse `pointerenter/leave/move`, drag/resize `move/endMove`, keyboard focus → `enter` at the centre, blur → `leave(…, false)`. Touch (`pointerType === 'touch'`): `enter` on `pointerdown`, `leave(…, false)` on `pointerup`.
- [ ] **Step 3:** Leaving edit mode calls `leave(…, false)` on every card before destroying.
- [ ] **Step 4: Browser check** in dark and light themes: drop + flood on entering an edge, ripples on hover, slosh when dragging, retract into a cursor-following drop; reduced motion (DevTools emulation) → flat blue; outside edit mode the Performance panel shows no rAF activity and there's no `canvas` in the Overview DOM.
- [ ] **Step 5:** `npm run lint && npm run build` pass. **Commit** `feat(overview): intro-water effect while editing`.

### Task 8: Docs

**Files:**
- Modify: `docs/PRD.md` (new row **F29 Editable Overview**, MVP ✅; §3 As-built line; §7 Overview screen mentions Edit layout), `docs/DESIGN.md` (edit mode, widget library, water motion, reduced motion), `README.md` (feature row; test count)

- [ ] **Step 1:** Update the three docs; run `cd backend && npm test` to get the new test count for the README.
- [ ] **Step 2: Commit** `docs: editable Overview`.
