# Autumn Study Desk and Winter Aurora Camp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Autumn and Winter moods an Overview sky like the other five: a lo-fi study desk whose iced latte is the budget left (Autumn) and an aurora camp whose northern lights are the month's savings (Winter).

**Architecture:** Two pure helpers (`src/lib/studyDesk.js`, `src/lib/aurora.js`) turn existing numbers into states and lines. Two SVG components in `features/mood/` (`AutumnSky.jsx`, `WinterSky.jsx`) draw the scenes in the free space from `useSkyArea`, with CSS-only motion, and are mounted in `DashboardPage` next to the other skies. No backend change.

**Tech Stack:** React 19, TanStack Query hooks already in the app (`useBudgetNumbers`, `useSummary`, `useTasks`), plain SVG + CSS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md` (demo: `docs/design/mood-demos/autumn-winter-genz.html`, objects `A2` and `W3`)

## Global Constraints

- Shown only on its mood: `useMood().mood === 'AUTUMN'` / `'WINTER'`; otherwise the component returns `null`.
- Placement like the Spring sky: `useSkyArea(ref, true)`, box right-aligned, aspect 400 × 230, hidden under 150 px wide; speech bubble hidden under 260 px wide; root class added to the `.ov-head > :not(...)` exclusion in `features/dashboard/dashboard.css`.
- Motion: CSS transform and opacity only; `--still` class when `effects` is off; paused when `useTabHidden()`; nothing moves under `prefers-reduced-motion`.
- Ink, paper and flat shapes with design tokens plus `--tint`; never pixel art; never an amount on either scene.
- Exact copy (latte, by % left): ≥ 50 or no ratio "locked in. latte's still full"; 20–49 "half a latte, half the syllabus"; 1–19 "running on ice cubes + vibes"; ≤ 0 "budget's out. library water it is"; tap "*sip* ok, one more chapter". Sticky note: "{title} · in Nd" / "· today" / "· late", title cut to 12 characters with "…", fallback "plan ur week"; second note "u got this".
- Exact copy (aurora): overspent "aurora's on break (overspent)"; no earnings and no spending "quiet sky. log something?"; 0–9% "faint glow. it's a start"; 10–24% "the sky's glowing up"; ≥ 25% "main character sky rn". Wishes in turn: "manifesting 40% saved", "wish granted: no impulse buys", "universe said: chill on swiggy", "manifesting a fat invoice".
- The frontend has no test runner: pure helpers are checked with a Node script (as for `bloom.js`, `nightOwl.js`); components are checked in the running app on a test account (`sky-<digits>@example.test` on 127.0.0.1:5173), never the owner's account.
- Commits: conventional, on branch `feat/autumn-winter-skies`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **No budget set and no earnings yet (new month, day 1):** latte full, line "locked in…", no NaN in the level (Task 1 `latteFor(null)`).
2. **Budget slider dragged while editing:** the latte follows the draft live, like the Rainy sky, because both read `useBudgetNumbers().ratio` (Task 2 check in app).
3. **To-do due today or already late, in India time near midnight:** "· today" vs "· late" uses IST day keys, not UTC (Task 1 `nextDueNote` with 23:50 IST cases).
4. **Long name in the welcome text leaves a narrow strip:** the scene shrinks or hides and never sits behind text; the bubble hides under 260 px (Tasks 2–3 check at 390 px and with a long name).
5. **Effects off, reduced motion, hidden tab:** both scenes stand still, taps still change the bubble (Tasks 2–3 checks).

---

### Task 1: Pure helpers

**Files:**
- Create: `frontend/src/lib/studyDesk.js`, `frontend/src/lib/aurora.js`
- Test: Node check script `<scratchpad>/skies-check.mjs` (not committed)

**Interfaces:**
- Produces: `latteFor(ratio: number|null) -> { left: number (0..1), pctLeft: number (0..100, whole), line: string }`; `nextDueNote(tasks: Task[]|undefined, now: Date) -> string` (Task = `{ title, done, dueDate|null }`); `auroraFor(summary: {earnedPaise, spentPaise}|undefined) -> { stage: 'clouds'|'faint'|'glow'|'full', strength: number (0..1), line: string }`; `WISHES: string[]` (the four wishes in order).

- [ ] **Step 1: Write the check script first** with these cases (exact values):
  - `latteFor(null)` → `{ left: 1, pctLeft: 100, line: "locked in. latte's still full" }`
  - `latteFor(0.38)` → `pctLeft: 62`, same line; `latteFor(0.5)` → `pctLeft: 50`, "locked in…"; `latteFor(0.51)` → `pctLeft 49`, "half a latte, half the syllabus"; `latteFor(0.8)` → `pctLeft 20`, "half a latte…"; `latteFor(0.81)` → `pctLeft 19`, "running on ice cubes + vibes"; `latteFor(0.99)` → `pctLeft 1`, "running on ice cubes…"; `latteFor(1)` and `latteFor(1.3)` → `left 0, pctLeft 0`, "budget's out. library water it is".
  - `nextDueNote([], now)` → "plan ur week"; done tasks and tasks without `dueDate` ignored; due 20 days out ignored; earliest due wins.
  - With `now` = 2026-12-06T18:20:00Z (23:50 IST, 6 Dec): due 2026-12-06T10:00:00Z → "Submit report · today" for title "Submit report"; due 2026-12-05T10:00:00Z → "· late"; due 2026-12-12T04:00:00Z → "· in 6d"; title "Quarterly GST filing" → "Quarterly GS… · in 6d".
  - `auroraFor(undefined)` and `auroraFor({earnedPaise:0, spentPaise:0})` → stage `faint`, "quiet sky. log something?"; `{earnedPaise:0, spentPaise:500}` → `clouds`, "aurora's on break (overspent)"; `{100000, 120000}` → `clouds`; saved 5% → `faint`, "faint glow. it's a start", strength 0.15 + 0.85×5/40; 10% → `glow`; 24% → `glow`; 25% → `full`, "main character sky rn"; 60% → strength 1.
- [ ] **Step 2: Run it** with `node <scratchpad>/skies-check.mjs`. Expected: fails with "Cannot find module …/studyDesk.js".
- [ ] **Step 3: Implement** both modules. % left = `Math.round((1 - clamp(ratio, 0, 1)) * 100)` and bands compare on `pctLeft`; IST day keys via `istDayKey` from `lib/dates.js`; days = difference of the two IST calendar dates.
- [ ] **Step 4: Run the script.** Expected: every case prints ok, exit code 0; `npm run lint` in `frontend/` shows no errors.
- [ ] **Step 5: Commit** `feat(mood): study desk and aurora helpers`.

### Task 2: Autumn study desk

**Files:**
- Create: `frontend/src/features/mood/AutumnSky.jsx`, `frontend/src/features/mood/autumn.css`
- Modify: `frontend/src/features/dashboard/DashboardPage.jsx` (mount `<AutumnSky />` after `<NightOwlSky />`), `frontend/src/features/dashboard/dashboard.css` (add `.autumn-sky` to the exclusion)

**Interfaces:**
- Consumes: `latteFor`, `nextDueNote` (Task 1); `useBudgetNumbers()` (`ratio`, `loading`, `error`) from `features/dashboard/useBudget.js`; `useTasks()` from `useDues.js`; `useSkyArea`, `skyAreaVars`, `useTabHidden` from `useSkyArea.js`; `useMood()`.
- Produces: default export `AutumnSky()`; root `div.autumn-sky` (`aria-hidden`), modifiers `--still`, `--paused`.

- [ ] **Step 1:** Port the demo's `A2` drawing to JSX: window (clip-path id from `useId`), tree, leaf clumps, falling leaves (`.autumn-fall`, 6 leaves), sill, sticky notes (`nextDueNote` text and "u got this"), lamp + warm cone, desk, textbooks, sleeping cat with "z", notebook + pencil, latte with level from `latteFor(ratio).left`, sleeve "{pctLeft}%", straw, bubble `latteFor(...).line`. Loading/error: full latte, no bubble.
- [ ] **Step 2:** Tap on the svg (`onClick`, pointer only): set a `sip` state for 2.2 s (bubble "*sip* ok, one more chapter", latte level −0.04, `.is-sipping` class runs the ice, straw-bubble and gust keyframes). With `--still`, only the bubble changes.
- [ ] **Step 3:** `autumn.css`: colours from tokens (`--tint`, `--text`, `--paper`/`--surface`, a warm `#ffcf6b`/`#f2a93b` and dry `#8a6a4a`/`#7a5a3a` like the Analytics page), keyframes for fall, z, scribble, sip; `--still`, `--paused` and reduced-motion rules stop them.
- [ ] **Step 4: Check in the app** (test account, mood Autumn): scene beside the welcome text; latte matches the Budget card's % left; dragging the budget slider moves it; a to-do due in 3 days shows on the note; tap works; effects off stills it; light and dark; 390 px; no console errors. Then `npm run lint` and `npm run build`.
- [ ] **Step 5: Commit** `feat(mood): autumn study desk sky`.

### Task 3: Winter aurora camp

**Files:**
- Create: `frontend/src/features/mood/WinterSky.jsx`, `frontend/src/features/mood/winter.css`
- Modify: `DashboardPage.jsx` (mount `<WinterSky />`), `dashboard.css` (add `.winter-sky`)

**Interfaces:**
- Consumes: `auroraFor`, `WISHES` (Task 1); `useSummary()`; `useSkyArea`, `skyAreaVars`, `useTabHidden`; `useMood()`.
- Produces: default export `WinterSky()`; root `div.winter-sky` (`aria-hidden`), modifiers `--still`, `--paused`, `--{stage}`.

- [ ] **Step 1:** Port the demo's `W3` drawing: rounded night panel, stars (fixed seeded positions), three aurora ribbons as static wavy paths twice the panel width with vertical gradients (gradient ids from `useId`), mountains with snow caps, ground, tent with warm door, stargazer; clouds for `clouds`. Ribbons scaled vertically and faded by `strength`.
- [ ] **Step 2:** CSS motion: ribbons slide sideways on a loop (`translateX`, 18–30 s each) and breathe (`scaleY`, opacity); stars twinkle. Tap: next wish in the bubble for 2.6 s and a shooting-star keyframe; with `--still`, only the bubble changes.
- [ ] **Step 3: Check in the app** (test account, mood Winter): stage matches saved ÷ earned on the Overview's Saved card; tap cycles wishes; effects off, light/dark, 390 px, no console errors; `npm run lint`, `npm run build`.
- [ ] **Step 4: Commit** `feat(mood): winter aurora camp sky`.

### Task 4: Docs and final check

**Files:**
- Modify: `docs/PRD.md` (As built rows "Autumn sky (F30, Autumn)" and "Winter sky (F30, Winter)"; F30 row mentions both and this spec), `docs/DESIGN.md` (a paragraph per sky next to the Night owl one)

- [ ] **Step 1:** Update the docs to match what shipped.
- [ ] **Step 2: Final check:** `npm test` and `npm run lint` in `backend/` (unchanged, must stay green), `npm run lint` and `npm run build` in `frontend/`, the Task 1 script.
- [ ] **Step 3: Commit** `docs: autumn and winter skies`.
