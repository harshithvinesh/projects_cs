# Summer sky (design)

Status: approved · Date: 2026-12-05 · Builds on: `2026-12-04-mood-themes-design.md` (F30)

## Why
The owner wants each mood to have its own living background, the way their own "rainy person" side shows in the intro's water. Summer (the **Sunny** mood) comes first; the other moods follow one at a time with their own designs. The reference is a short looping video the owner supplied (only its sun matters, not its waves): a flat, red-orange disc with a slightly wobbly hand-drawn edge, whose short rays grow out of the edge, become a ring of long rays with short dashes between them, then pull back into bumps, on a loop of a few seconds. No glow, no gradient.

Reference, frame by frame (from the owner's 10 s video, sampled every 1.25 s): the sun is a solid disc about a third of the frame wide, its outline slightly uneven like a hand-cut shape. At the start the edge has only a few tiny bumps. The bumps grow outward into rays: about 10–12 long rays with a short dash between each pair, rays slightly uneven in length and thickness, round-ended, separated from the disc by a small gap. At full extension the long rays reach roughly 40% of the disc's radius beyond the edge. Then they shrink back to bumps and the loop repeats; the disc itself doesn't move or pulse. The frames are not stored in the repo (the video is someone else's artwork); this description is the reference.

## Decided with the owner
- **Sunny only, for now.** The sky appears only when the account's mood is `SUNNY` (the golden one). Other moods look exactly as today.
- **The sun travels on its own with the real time** (not draggable): rises in the morning, crosses, sets in the evening; as evening comes the light gets dimmer; at night a moon comes up.
  **Changed by the owner (Dec 2026):** the sun now stays at one spot with clouds and birds around it (`summerScene` in `src/lib/sky.js`); the time still sets its colour and dimming and brings the moon to the same spot at night.
- **Small light around the sun = the drawn rays**, breathing in and out as in the video. Never a radial-gradient glow.
- **Edit layout water reacts to the season:** in summer it shows light catching the water (reflection / refraction glints).
- **Approach 1:** an inline SVG drawing animated with CSS; JavaScript only moves it along the arc (about once a minute) and sets the time-of-day state.

## Calls I made (owner can correct)
- **Where (decided with the owner):** the sky reaches **up behind the header**: it spans from the top of the Overview page, behind the "Overview / December 2026" line, down through the welcome block (`.ov-top` in `OverviewTop.jsx`), roughly 200 px tall. **No layout change**: no card or filter moves. The arc's highest point stays just below the top navigation bar, and the sky never reaches the stat cards. Overview only, not other pages.
- **Colour (decoration, so no text-contrast rule applies to it):** the sun uses Sunny's bright tint `#f3b341` in **both** themes (the light-mode tint `#9a6400` exists for white text on buttons and would make the sun look brown). Evening blends it toward a warm orange-red (around `#e2552c`, the reference's colour). The moon is `#f1f0ec` with its unlit part in the page background colour in dark mode, and `#c9c7bf` with a `#9b9a94` unlit part in light mode, so it shows on both. *(builder check: my call)*
- **Clock:** India time (Asia/Kolkata, the app's rule), fixed times, no location asked:
  - day 06:00–16:30: full sun, rays breathe at full length;
  - evening 16:30–18:30: sun lower, colour deepens, rays shorter and fainter, the whole drawing a little dimmer;
  - night 18:30–06:00: no sun; a flat off-white moon follows the same arc, showing **the real phase** for that date (computed from the date, thin crescent to full). The moon doesn't breathe; it sits still.
- **The arc:** low at the left at 06:00, highest at 12:15, low at the right at 18:30 (the moon the same, 18:30 → 06:00). The sun moves a little each minute; only the rays animate continuously.
- **Readable text first:** the welcome text and the chips above/over the sky keep ≥ 4.5:1 contrast at every point of the arc, in dark and light mode, on phone and desktop. The builder may keep the arc in the empty space beside the text, shrink the sun on phones, or lower its opacity where it passes behind text; whichever keeps text readable.
- **Rules carried over from F30:** this is a change from F30's "effects play at moments only": the sky is always on, so it must be cheap (CSS transform/opacity animations only, no per-frame JavaScript); it **stops moving** (a still sun or moon at the right place) when the effects switch is off or the device asks for reduced motion; it pauses in a hidden tab; `aria-hidden`, `pointer-events: none`.
- **Water glints (Edit layout):** the water keeps its blue and its ripples; on Sunny, small bright glints appear where the ripples catch the light (the water simulation already computes a highlight term, `spec`, in `water.js`). Bright gold glints (`#ffd98a`) in the day and evening, silver (`#eef4ff`) at night, the same in both themes because the water is blue in both. No glints for other moods, with the effects switch off, or with reduced motion. *(builder check: my call: glints follow the effects switch like every other mood effect)*
- **While Edit layout is open** the sky keeps going as normal behind the welcome text. *(builder check: my call)*
- **Demo account:** works the same, using the tab's mood.

## Goals / non-goals / anti-goals
- Goals: a sun that looks like the reference and lives in real time; a moon at night; summer glints on the edit water.
- Non-goals: other seasons (next designs); draggable sun; real sunrise times by location; sound; the welcome page and KYM intro (unchanged); the video's waves.
- Anti-goals: anything that makes numbers or the welcome text harder to read; a glow or gradient sun; animation that keeps the CPU busy (per-frame JavaScript, repainting a canvas for the sky); motion for people who asked for less.

## Approaches
1. **Inline SVG + CSS animations (chosen).** Cheap on battery, sharp at any size, takes `--tint`, easy to freeze. Costs: the wobbly edge needs care; particle-heavy seasons (rain, snow) may need approach 2 later.
2. Canvas redrawn every frame (like `moodFx.js`): most freedom, but repaints constantly for something that barely moves. Rejected for an always-on background.
3. Lottie or a video file: closest to the reference, but a new dependency and an asset that can't easily take the tint, follow the clock or become a moon. Rejected.

## Design
**Pure time logic** `src/lib/sky.js` (no DOM, testable in Node):
- `skyAt(date) → { body: 'sun' | 'moon', phase: 'day' | 'evening' | 'night', x, y, dim, moonPhase }`: `x` 0–1 across the arc, `y` 0–1 height (0 = horizon), `dim` 0–1, `moonPhase` 0–1 (0 = new, 0.5 = full), all in Asia/Kolkata.
- `moonPhaseAt(date)` from a known new moon (2000-01-06 18:14 UTC) and the synodic month (29.530588 days).

**Component** `src/features/mood/SummerSky.jsx`, rendered inside `.ov-top` only when the mood is `SUNNY`:
- An absolutely positioned SVG behind the welcome text: the disc (a path with a slight wobble), a ring of rays (long rays and short dashes alternating) whose breathing is a CSS keyframe on `transform: scale()` / `opacity`, about a 4–6 s loop with rays staggered; the moon as a flat disc with a phase shadow.
- Position, colour and dim come from `skyAt(new Date())` as CSS custom properties, refreshed once a minute and when the tab becomes visible again.
- Still when `effects` is off or reduced motion (the CSS animation is removed; position still follows the clock).

**Water** `src/features/dashboard/board/water.js`: `createWaterFx({ glints })` with `glints` = `'sun' | 'moon' | null`, chosen by `Board.jsx` from `useMood()` (mood and `effects`) and `skyAt`; glints drawn as small bright points where the highlight term is strong, in gold (`--tint`) or silver.

**Docs:** PRD gets the as-built row and notes F30's "moments only" rule now has one exception (the Sunny sky); DESIGN.md motion section describes the sky and its reduced-motion behaviour.

## Tests
- Node check script for `sky.js`: 06:00 / 12:15 / 18:29 / 18:31 / 23:00 / 05:59 IST give the right body, phase and arc ends; `dim` rises through the evening; a known full-moon date and a known new-moon date give phase ≈ 0.5 and ≈ 0; times given in UTC are treated as IST.
- Browser: Sunny shows the sun at the right place now; other moods show nothing; faking the clock to evening and night shows the deeper sun and the moon; effects off and reduced motion give a still picture; welcome text contrast ≥ 4.5:1 along the arc (dark/light, 375 px and desktop); edit mode shows golden glints by day, silver at night, none on other moods; no frame-by-frame JavaScript while the Overview sits idle (performance panel).
- Frontend lint and build green.

## Left to the builder
Exact ray count, lengths and timing (match the reference's feel); the wobble shape; sun and moon sizes per screen width; how the evening colour blends; glint size and density.
