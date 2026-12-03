# Design: editable Overview board

> Status: draft, waiting for approval (reviewed by a fresh builder; its questions are settled in §5.2, §5.4, §5.8) · 4 Dec 2026 · prototype: `.superpowers/brainstorm/…/water-board-v3.html` (not in git)

## 1. Intent

Each person arranges their own Overview like a Notion page: drag cards to move them, pull a corner to resize them, remove the ones they don't use and add new ones from a widget library. **The arrangement belongs to the account:** whoever signs in sees their own layout on any device, and one user's changes never affect another's.

Editing should feel like playing with water, matching the intro animation: touching a card drops a bead of the intro blue onto it, which floods the card; dragging sloshes the water; leaving pulls it back into a drop that follows the cursor.

## 2. Goals, non-goals, anti-goals

**Goals**
- Edit mode on the Overview: move, resize, remove and add widgets on a 12-column snap grid. Cards push each other out of the way, Notion/iOS style.
- The layout is saved per account and loads on every device.
- A widget library with the current cards plus a few new ones built from data the app already has.
- The water effect from prototype v3, shown in edit mode only.
- Works on a phone (single column) and with the keyboard.

**Non-goals (this change)**
- No widgets that depend on features not built yet: TDS (F13), advance tax (F21), AI quick-add (F6). They join the library when their feature ships.
- No per-widget settings (e.g. choosing which category a widget shows). A widget's size is its only setting.
- No multiple saved layouts, sharing layouts or dashboard pages beyond the Overview.
- No changes to other screens.

**Anti-goals (a failure even if it works)**
- The water or the grid makes the normal (non-edit) Overview slower or busier. Outside edit mode the page looks and loads as today; no canvas, no animation loop.
- A layout from one account appears for another account, or a demo visitor's rearranging changes the demo for everyone.
- Clicking a button inside a card while editing does something (marks a bill paid, ticks a to-do).
- A broken or old saved layout leaves the Overview blank.

## 3. Constraints

- Project rules (`docs/AGENTS.md`): queries scoped by `userId`; every route validated with zod through `validate`; errors via `AppError`; new endpoint → Supertest tests for success, validation error and user isolation; no new dependency without asking.
- Stack as is: React 19 + plain CSS tokens; Express 5 + Prisma 6 + PostgreSQL 16.
- Mobile first (PRD non-functional). Light and dark themes (`[data-theme]`).
- `prefers-reduced-motion` must be respected.
- The demo account (`isDemoEmail`) is shared by everyone who tries the live site.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Our own grid engine, ported from the prototype; layout saved on the account | Most code to write, but no dependency, and the water effect owns the pointer events it needs. One layout everywhere for the user |
| B | `react-grid-layout` library, saved on the account | Less grid code, but a new dependency whose drag system fights the water canvas, and the snap-slot look is fixed by the library |
| C | Approach A, but saved only in the browser (`localStorage`) | Fastest, no backend; but phone and laptop differ and clearing the browser resets it. Rejected: the user wants it tied to the account |

**Decided by the user:** the layout is saved per account. **My call (stated, not asked):** build the engine ourselves (A), since the prototype already proves it and a library would get in the way of the water.

## 5. The design

### 5.1 What is and isn't a widget
Stays fixed at the top: crumb, welcome line with clients/sessions count, period buttons, *Log a session*, *Add expense*, and the new **Edit layout** button.
Everything below becomes the board. The three stat cards move out of `OverviewTop` into the board as widgets.

### 5.2 Widget library (first release)

| id | Title | Source | Default w×h | Min w×h |
|---|---|---|---|---|
| `earned` | Earned | summary (period) | 4×2 | 3×2 |
| `spent` | Spent | summary (period) | 4×2 | 3×2 |
| `saved` | Saved | summary (period) | 4×2 | 3×2 |
| `bars` | Earned vs spent | trend | 5×4 | 4×3 |
| `heat` | When you spend | spend times | 4×4 | 4×3 |
| `dues` | Due & owed | bills + owed | 3×5 | 3×3 |
| `todo` | To do | tasks | 4×3 | 3×2 |
| `latest` | Latest purchase | latest purchase | 4×3 | 3×3 |
| `recent` | Recent purchases | recent purchases | 8×3 | 4×3 |
| `topcats` *(new)* | Top categories | this period's spend by category | 4×3 | 3×3 |
| `yoy` *(new)* | vs same period last year | `summary` for the same range a year earlier (for *This FY*: the previous FY); no backend change. Headline: **spent** now vs then with % change; one line under it for earned | 4×2 | 3×2 |

Default layout = today's Overview arrangement as closely as the grid allows (stats row, then bars/heat/dues, then todo/latest, then recent). "Who owes you" from the prototype is dropped: Due & owed already shows it. "Months of runway" (F23) waits for a decision on what "savings" means.

Each widget is registered in one place (`frontend/src/features/dashboard/board/widgets.js`): id, title, component, default and minimum size, and whether it uses the period. Existing card components are reused as the widget bodies; they must fill their cell's height (scroll inside if their content is taller, e.g. a long to-do list).

### 5.3 The grid
- 12 columns, fixed row height (prototype: 74 px rows, 12 px gaps), cards placed at integer `{x, y, w, h}`.
- Moving or resizing snaps to the nearest cell; a dashed slot shows where it will land; overlapping cards are pushed down, and everything floats up to fill gaps (the prototype's `settle`).
- Card contents are made `inert` in edit mode, so nothing inside can be clicked or focused.
- Edit-mode controls on each card: remove (×) top-right, resize handle bottom-right.
- The library opens as a panel below the board in edit mode, listing widgets not on the board; adding one places it at the top-left, pushing others down, and scrolls to it.
- Edit-mode buttons: **Done** (save), **Cancel** (revert to what was loaded), **Reset to default**.

### 5.4 Phones and tablets (below 1100 px)
- The 12-column grid with resizing is used only from 1100 px up (where today's CSS already switches layouts).
- Below that the board shows the cards in a separate **stacked order**: two columns from 768 to 1099 px (cards flow in order, each at its own height), one column below 768 px. *(My call: this keeps one stored order for every narrow screen, so the saved format doesn't need a third layout.)*
- Edit mode on narrow screens: drag a card up or down (and ▲/▼ buttons) to reorder, remove, add. No resizing.
- The stacked order starts as the desktop reading order (sorted by `y`, then `x`) and becomes its own list the first time it's edited on a narrow screen. Adding a widget puts it first in both; removing it removes it from both.

### 5.5 Saving per account
- **Storage:** a nullable JSON column `User.dashboardLayout` (Prisma `Json?`), via a new migration. `null` = use the default.
- **Shape (version 1):**
  ```json
  { "v": 1,
    "desktop": [{ "id": "earned", "x": 0, "y": 0, "w": 4, "h": 2 }],
    "phone": ["earned", "spent", "saved"] }
  ```
  `phone` is the stacked order for every screen below 1100 px; it may be `null` (follow desktop order).
- **API** (in the dashboard module, behind `protect`):
  - `GET /api/dashboard/layout` → `{ data: layout | null }` for the logged-in user.
  - `PUT /api/dashboard/layout` → validated body, stored, returns `{ data: layout }`.
  - `DELETE /api/dashboard/layout` → back to default, `204`.
- **Validation (zod):** `v` = 1; `desktop` 0–30 items; ids from the known widget list, no duplicates; integers with `0 ≤ x`, `1 ≤ w ≤ 12`, `x + w ≤ 12`, `0 ≤ y ≤ 500`, `1 ≤ h ≤ 12`; `phone` contains exactly the same ids as `desktop`. Overlaps are allowed at the API level; the frontend settles them on load. The list of widget ids lives in the backend schema too, so a new widget needs both updated.
- **Loading:** the frontend fetches the layout with TanStack Query alongside the cards. Unknown ids (a widget that was later removed) are dropped; sizes below a widget's minimum are raised; then the layout is settled. If the stored layout fails to parse, the default is shown (never a blank page).
- **When it saves:** on **Done**, not on every drag. While saving, Done shows a spinner; on failure the board stays in edit mode with an error message and a retry.
- **Demo account:** its layout changes are **not** saved to the account (so visitors can't change the demo for each other). Edit mode works fully, but the result is kept in the browser tab only (`sessionStorage`) with a note: "This is the shared demo, so your layout resets when you close the tab." The `PUT` and `DELETE` routes return `403 DEMO_READ_ONLY` for the demo account, like profile changes.
- Account deletion already cascades (it's a column on `User`); the CSV export doesn't need it.

### 5.6 The water effect (edit mode only)
As in prototype v3:
- **Mouse enters a card:** a small teardrop falls ~70 px onto the entry point (220 ms), with a tiny splash ring; the card then floods from that point with a wobbly, foamy edge (~550 ms). Card text turns white with a soft shadow.
- **While wet:** a height-field ripple simulation (5 px cells, two buffers, damping 0.985) shaded in the intro blue `rgb(109,160,214)`. Cursor movement leaves ripples; a faint shimmer when still.
- **Dragging/resizing:** acceleration piles water up on the side opposite the motion and it sloshes back when you stop; ripples start at the leading edge and run back through the card.
- **Leaving:** the water retracts toward the exit point (~420 ms), becomes a drop that chases the cursor and shrinks into it (~650 ms).
- **Touch:** the drop falls on touch-down in edit mode; the water retracts when the finger lifts (no chase drop, since there's no cursor).
- **Reduced motion:** cards turn flat blue instantly; no drops, no simulation.
- **Performance:** one shared `requestAnimationFrame` loop, running only while some card is wet or a drop is on screen; the canvases and the page-wide drop overlay exist only in edit mode.

### 5.7 Keyboard and screen readers
- In edit mode each card is focusable (`role="group"`, labelled with its title).
- Arrow keys move the focused card one cell; Shift+arrows resize it; Delete/Backspace removes it; Escape cancels a drag in progress.
- Each change is announced through a polite live region ("Spent moved to column 5, row 3").
- Focus shows the same blue water state as hovering (flood from the card's centre).

### 5.8 Build order
The water effect (§5.6) is built last, as its own step on top of a working, saved board, so the board can ship even if the water needs more tuning. *(My call.)*

## 6. Files this touches
- **Backend:** `prisma/schema.prisma` + new migration; `src/modules/dashboard/` (layout routes, a `dashboard.schema.js` for the layout zod schema, service functions, tests).
- **Frontend:** `features/dashboard/DashboardPage.jsx`, `OverviewTop.jsx` (stat cards split out), new `features/dashboard/board/` (grid engine, card shell, water, library, widget registry, the two new widgets), `api/index.js` (layout calls), `dashboard.css`.
- **Docs:** `API.md` (layout endpoints), `DATABASE.md` (`dashboardLayout`), `PRD.md` (new requirement row and as-built line), `DESIGN.md` (edit mode and water motion).

## 7. Tests
- **Backend (Supertest):** GET returns `null` by default; PUT then GET round-trips; validation errors (unknown id, duplicate id, `x + w > 12`, phone/desktop mismatch); another user's PUT never changes this user's layout; DELETE resets; demo account gets 403 on PUT/DELETE.
- **Frontend:** the project has no frontend test runner. The grid logic (`settle`, snapping, load-time repair of a stored layout) goes in plain functions in `board/layout.js` so it can be unit-tested if one is added; until then it is checked in the browser along with the water and keyboard behaviour. `npm run lint` and `npm run build` must pass.

## 8. Left to the builder
- Exact default `{x,y,w,h}` for each widget, as long as the default looks like today's Overview.
- How "Top categories" gets its data: a small new dashboard endpoint or extending `summary`, following the dashboard module's patterns.
- How existing card components adapt to fill a resizable cell.
- Splitting the work into commits.
