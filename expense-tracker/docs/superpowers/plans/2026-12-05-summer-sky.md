# Summer Sky Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Sunny mood, a hand-drawn sun (or a moon at night) travels across the Overview header with real India time, and the Edit layout water shows gold or silver glints.

**Architecture:** Pure time logic in `src/lib/sky.js` (no DOM, checked with a Node script). A `SummerSky` React component draws an inline SVG behind the crumb and welcome block; position, colour and dim are CSS custom properties refreshed once a minute; the rays breathe with CSS keyframes only. `water.js` gets an optional `glints` mode that `Board.jsx` picks when Edit layout opens.

**Tech Stack:** React 19 + Vite, plain CSS tokens, inline SVG, canvas 2D (existing water). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-summer-sky-design.md`

## Global Constraints
- Only when the mood is `SUNNY`; every other mood looks exactly as today. Overview only.
- Time is Asia/Kolkata whatever the device timezone: day 06:00–16:30, evening 16:30–18:30, night 18:30–06:00; arc low-left 06:00, highest 12:15, low-right 18:30; the moon follows the same arc 18:30 → 06:00.
- Sun `#f3b341` in both themes, evening blends toward `#e2552c`. Moon `#f1f0ec` with the unlit part in the page background (dark); `#c9c7bf` with a `#9b9a94` unlit part (light).
- Never a glow or gradient sun. Rays: about 10–12 long rays with a short dash between each pair, round ends, a small gap from the disc, reaching about 40% of the radius at full length, breathing on a 4–6 s loop. The disc doesn't move or pulse. The moon doesn't breathe.
- No per-frame JavaScript: CSS `transform`/`opacity` animations only; JS updates once a minute and on `visibilitychange`.
- Still picture (right place, no animation) when effects are off or `prefers-reduced-motion: reduce`; animation paused while the tab is hidden. `aria-hidden="true"`, `pointer-events: none`.
- Sky reaches up behind the "Overview / …" crumb, down through `.ov-top`, roughly 200 px; no card or filter moves; it never reaches the widgets below.
- Welcome text and chips keep ≥ 4.5:1 contrast at every point of the arc, dark and light, 375 px and desktop.
- Glints: gold `#ffd98a` by day and evening, silver `#eef4ff` at night; none for other moods, with effects off, or with reduced motion.
- The reference video's frames are never added to the repo. No real names in screenshots or checks.

## Review Focus
1. A tab left open across 18:30 (or 06:00): the sun must become the moon within about a minute, without a reload. → Task 2 step 6 (clock-offset check).
2. A device set to another timezone (e.g. a laptop on US time): the sky still follows India time. → Task 1 check runs under `TZ=America/New_York`.
3. A long display name on a 320 px phone: the sun or moon must not sit behind the name or chips (contrast). → Task 2 step 7.
4. The mood or effects switch changed in Settings, then back to Overview without reload: the sky appears, disappears or freezes accordingly. → Task 2 step 8.
5. Edit layout opened at night on Sunny: silver glints, not gold; on Rainy: plain water exactly as before. → Task 3 step 5.

---

### Task 1: Sky clock (`sky.js`)

**Files:**
- Create: `frontend/src/lib/sky.js`
- Test: scratchpad `sky-check.mjs` (Node, `node:assert/strict`, imports `frontend/src/lib/sky.js` by absolute path)

**Interfaces:**
- Produces:
  - `skyAt(date: Date) → { body: 'sun'|'moon', phase: 'day'|'evening'|'night', x: number, y: number, dim: number, moonPhase: number }`
    - IST minute `m = (UTC minutes of day + 330) mod 1440`.
    - Sun when `360 ≤ m < 1110`: `x = (m − 360) / 750`; phase `day` if `m < 990`, else `evening`; `dim = 0` in the day, `(m − 990) / 120` in the evening.
    - Moon otherwise: `x = ((m − 1110 + 1440) mod 1440) / 690`; phase `night`; `dim = 0`.
    - `y = sin(π·x)` for both (0 = horizon, 1 = top). Seconds count (fractional minutes).
  - `moonPhaseAt(date: Date) → number` in [0, 1): `((date − Date.UTC(2000,0,6,18,14)) / (29.530588 days)) mod 1`, made positive. 0 = new, 0.5 = full.
  - `glintsFor({ mood: string, effects: boolean, reducedMotion: boolean, date: Date }) → 'sun'|'moon'|null`: null unless `mood === 'SUNNY' && effects && !reducedMotion`; else `skyAt(date).body`.

- [ ] **Step 1: Write the failing check** `sky-check.mjs`. Build dates with `new Date('2026-12-05T06:00:00+05:30')` etc. Assert (numbers to 3 decimals unless noted):
  - 06:00 → `{ body:'sun', phase:'day', x:0, y:0, dim:0 }`
  - 12:15 → `x 0.5`, `y 1`, phase `day`
  - 16:30 → phase `evening`, `dim 0`; 17:30 → `dim 0.5`
  - 18:29 → `body 'sun'`, phase `evening`, `x > 0.998`, `dim > 0.99`
  - 18:31 → `body 'moon'`, phase `night`, `x ≈ 1/690`
  - 23:00 → moon, `x ≈ 270/690`; 05:59 → moon, `x ≈ 689/690`
  - `moonPhaseAt(new Date('2024-04-23T23:49Z'))` within 0.03 of 0.5 (full moon); `moonPhaseAt(new Date('2024-04-08T18:21Z'))` within 0.03 of 0 or 1 (new moon); result always in [0, 1) including for a date before 2000.
  - `glintsFor`: `SUNNY`/effects/no reduce at 12:00 IST → `'sun'`; at 17:00 → `'sun'`; at 22:00 → `'moon'`; `RAINY` → null; effects false → null; reducedMotion true → null.
- [ ] **Step 2: Run** `node sky-check.mjs` → FAIL (module not found).
- [ ] **Step 3: Implement** `sky.js` with the three exports above. No imports, no DOM.
- [ ] **Step 4: Run** `node sky-check.mjs` and `TZ=America/New_York node sky-check.mjs` → both pass.
- [ ] **Step 5: Verify** `npm run lint` in `frontend/` → clean. **Commit** `feat(ui): sky clock for the summer sky`.

### Task 2: The sky on the Overview

**Files:**
- Create: `frontend/src/features/mood/SummerSky.jsx`, `frontend/src/features/mood/sky.css`
- Modify: `frontend/src/features/dashboard/DashboardPage.jsx:56-60` (wrap the crumb and `<OverviewTop>` in `<div className="ov-head">` with `<SummerSky />` as its first child), `frontend/src/features/dashboard/dashboard.css` (`.ov-head`)
- Test: browser checks (dev servers via `preview_start` `api` + `web`, a made-up test account)

**Interfaces:**
- Consumes: `skyAt`, `moonPhaseAt` (Task 1); `useMood()` → `{ mood, effects }` from `src/app/useMood.js`.
- Produces: `export default function SummerSky()`: renders `null` unless `mood === 'SUNNY'`; otherwise `<div className="summer-sky" aria-hidden="true">` holding one `<svg>` (sun or moon). Classes: `summer-sky--still` (effects off), `summer-sky--paused` (tab hidden), `summer-sky--evening`, `summer-sky--night`. CSS vars on the root: `--sky-x`, `--sky-y`, `--sky-dim` (from `skyAt`).

- [ ] **Step 1: Browser repro (RED).** Log in as a test account set to Sunny, open Overview: `document.querySelector('.summer-sky')` is `null`.
- [ ] **Step 2: Layout wrapper.** `.ov-head { position: relative; display: grid; gap: 14px; }`; `.ov-head > :not(.summer-sky) { position: relative; z-index: 1; }`. Check with a screenshot before/after on Classic that nothing moved (crumb, name, chips at the same y; compare `getBoundingClientRect().top` of `.ov-top` and `.overview__filters`).
- [ ] **Step 3: `SummerSky.jsx`.**
  - State: `now` from `clock()`, where `clock()` is `new Date()` except in `import.meta.env.DEV` when the URL has `?skyAt=<ISO>`: then the offset `skyAt − Date.now()` is taken once at load and added each time (the clock keeps running from that point).
  - `setInterval` 60 s + `visibilitychange` listener refresh `now`; hidden tab sets `summer-sky--paused`. Clean both up on unmount.
  - Sun: a wobbly disc path built once at module load (polar points with a small deterministic wobble), plus a ring of rays: 11 long rays alternating with 11 short dashes, round caps, each in its own `<g transform="rotate(…)">`, starting a small gap outside the disc.
  - Moon: flat disc in the moon colour and the unlit part drawn over it as a terminator path from `moonPhaseAt(now)`; no animation.
  - Sizes: sun disc about 34 px radius on ≥ 768 px, 22 px below; moon about 80% of that.
- [ ] **Step 4: `sky.css`.**
  - `.summer-sky { position:absolute; inset:0; pointer-events:none; z-index:0; overflow:hidden; }`. The body's `left`/`top` come from `--sky-x`/`--sky-y` (`top` uses `1 − y` so the peak sits near the top of `.ov-head`, the ends near its bottom). The arc spans the space right of the welcome text: 45%–95% of the width on ≥ 768 px, 58%–96% below.
  - Ray breathing: one `@keyframes sky-ray` on `transform: scaleY()` (origin at the ray's inner end, `transform-box: fill-box`) and `opacity`, about 5 s, `animation-delay` staggered per ray so they grow from bumps into full rays and back. Rays at full length ≈ 40% of the radius.
  - Evening: fill `color-mix(in srgb, #f3b341, #e2552c calc(var(--sky-dim) * 100%))`, rays shorter (scale capped lower) and the whole sun `opacity: calc(1 − var(--sky-dim) * 0.35)`.
  - Moon colours per theme from the Global Constraints (`:root[data-theme='light'] .summer-sky …`).
  - `.summer-sky--still *, .summer-sky--paused *` and `@media (prefers-reduced-motion: reduce)` → `animation: none` / `animation-play-state: paused` (still shows rays at a mid length, not hidden).
- [ ] **Step 5: Browser check (GREEN).** Sunny: `.summer-sky` exists, sun at the expected `x` for the real time; Rainy/Classic: no `.summer-sky`. `?skyAt=2026-12-05T17:45:00+05:30` → deeper colour, shorter rays; `?skyAt=2026-12-05T23:00:00+05:30` → moon, no ray animation, visible in dark and light. Effects off → `getAnimations()` on the sky is empty. Emulated reduced motion → same. Screenshot each (test account only).
- [ ] **Step 6: Clock crossing (Review Focus 1).** Open `?skyAt=2026-12-05T18:29:20+05:30`, wait ~70 s → `.summer-sky--night` and the moon are there without reload.
- [ ] **Step 7: Contrast (Review Focus 3).** For dark and light, at 320 px, 375 px and 1280 px, with the test account's name set to a long made-up name ("Venkatanarayana Subramaniam"), step `?skyAt` through 06:30, 09:00, 12:15, 15:00, 17:45, 23:00: no overlap between the sun/moon box and the text boxes of `.overview__crumb`, `.ov-hello__name`, `.ov-hello__meta` (compare `getBoundingClientRect`s), or where they overlap, computed text-vs-sky contrast ≥ 4.5:1. If a case fails, adjust the arc span or size for that width and re-run.
- [ ] **Step 8: Live switches (Review Focus 4).** On Overview, change the mood to Rainy in Settings, go back: no sky. Back to Sunny: sky. Turn effects off: still. No reload in between.
- [ ] **Step 9: Idle cost.** Performance panel or `requestAnimationFrame` counter for 5 s with Overview idle on Sunny: no JS frame callbacks from the sky (only compositor animations).
- [ ] **Step 10: Verify** `npm run lint`, `npm run build` in `frontend/`, `node sky-check.mjs`. **Commit** `feat(ui): summer sky on the Overview`.

### Task 3: Glints on the Edit layout water, and docs

**Files:**
- Modify: `frontend/src/features/dashboard/board/water.js` (`createWaterFx(options)`, the per-cell colour in `draw()` ~line 300), `frontend/src/features/dashboard/board/Board.jsx:300-319`, `docs/PRD.md` (§3 as-built row, F30 note), `docs/DESIGN.md` (motion section)
- Test: scratchpad `sky-check.mjs` (add `glintAmount` checks), browser checks

**Interfaces:**
- Consumes: `glintsFor` (Task 1), `useMood()`.
- Produces: `createWaterFx({ glints = null } = {})`, `glints: 'sun'|'moon'|null`; `export const GLINT_RGB = { sun: [255,217,138], moon: [238,244,255] }`; `export function glintAmount(spec: number) → number` in [0, 1], 0 for `spec ≤ 40`, rising to 1 at `spec ≥ 120` (only the brightest ripple crests glint).

- [ ] **Step 1: Failing check.** Add to `sky-check.mjs`: import `water.js`; `glintAmount(0) === 0`, `glintAmount(40) === 0`, `glintAmount(120) === 1`, `glintAmount(500) === 1`, `0 < glintAmount(80) < 1`, monotonic over 0…200; `GLINT_RGB.sun` deep-equals `[255,217,138]`.
- [ ] **Step 2: Run** → FAIL (`glintAmount` not exported).
- [ ] **Step 3: Implement.** In `draw()`, when `glints` is set, mix each cell toward `GLINT_RGB[glints]` by `glintAmount(spec)` after the usual lift; with `glints` null the pixel maths is unchanged. The reduced-motion flat fill stays as is (no glints). `Board.jsx`: read `useMood()` and when editing starts call `createWaterFx({ glints: glintsFor({ mood, effects, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, date: new Date() }) })`; the choice is fixed for that edit session (the effect's deps stay `[editing]`; read mood/effects through a ref).
- [ ] **Step 4: Run** `node sky-check.mjs` → pass.
- [ ] **Step 5: Browser check (Review Focus 5).** Sunny by day: Edit layout, stir a card → gold pixels near crests (sample the card canvas for pixels close to `#ffd98a`). `?skyAt=…T23:00…` → silver, no gold. Rainy and effects-off → no glint-coloured pixels; water looks as before.
- [ ] **Step 6: Docs.** PRD §3 row "Summer sky (F30)": Sunny shows a sun that follows India time and a moon at night behind the Overview header; Edit layout water glints; files. Add to F30's line that the Sunny sky is the one always-on effect. DESIGN motion section: the sky, its timings, still with effects off / reduced motion, paused when hidden.
- [ ] **Step 7: Verify** `npm run lint`, `npm run build` in `frontend/`, `node sky-check.mjs`; backend untouched. **Commit** `feat(ui): summer glints on the edit water` and `docs: summer sky`.
