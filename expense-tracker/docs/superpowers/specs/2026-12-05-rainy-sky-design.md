# Rainy sky (design)

Status: approved (owner: "go with your suggestion", "yeah do it") · Date: 2026-12-05 · Builds on: `2026-12-05-summer-sky-design.md`, `2026-12-04-mood-themes-design.md` (F30)

## Why
Each mood gets a living background in the Overview header; Sunny has its sun and moon. Rainy comes next: clouds with a light drizzle. The owner also wants the sky to say something: when money needs attention, the drizzle turns into a **thunderstorm**, so a glance at the header tells them to look at their dues.

## Decided with the owner
- **Rainy only.** Clouds with "mini rain" behind the Overview header, in place of the sun. Other moods unchanged.
- **Storm when any one is true** (the owner took my suggestion):
  1. a bill is **past its due date** and not paid (`!settled && !paidRecently && daysUntil(dueDate) < 0`, the same rule the Due & owed card uses for "late");
  2. a client session has been **unpaid for more than 7 days** (`daysAgo(date) > 7`);
  3. **spent more than earned this month** (this month's Saved < ₹0), whatever period the page shows.
  There are no budgets yet (F11 is "Later"); "budget low" means rule 3 until budgets exist.
  **Superseded (Dec 2026):** the monthly budget now drives the Rainy sky in four steps, and rule 3 is replaced by the budget; see `2026-12-05-budget-weather-design.md`.
- **Approach:** like the summer sky, an inline SVG drawing animated with CSS; JavaScript only decides drizzle vs storm and where the clouds go. The storm check runs in the browser from data the Overview already loads, so paying a bill or marking a session paid clears the storm at once.
- **Edit layout water on Rainy:** small rain-drop ripples land on wet cards (my call, accepted).

## Calls I made (owner can correct)
- **Where:** the same free space the sun uses (right of the welcome text; on phones the strip above the name), measured the same way, so cloud and rain never sit behind text. The measuring is shared with the summer sky.
- **Look (changed by the owner after the first build):** one group in the middle of the free area: **two clouds close together in front** with rain under them, and **a bigger cloud behind** them. Drifting slowly sideways; short rain streaks under each front cloud. No group if the free area is too small for it.
- **Style (owner, from a reference picture, then "go with chalk" after a demo):** ink-drawn clouds: round puffs drawn as arcs, short creases where two puffs meet, a soft rounded underside with pen hatching that follows it and thins out going up (rows at least ~4.5 px apart at any size). Dark theme is **chalk** (dark `--surface` clouds, `--text` outline, `--text-muted` hatching); light theme is **paper** (near-white `--surface` clouds, dark ink), since chalk only exists on a dark page. Rain the mood's `--tint`. The earlier fog was dropped: the ink style reads cleaner without it.
- **Storm:** heavier clouds (`--chip` fill in dark, `--faint` in light; hatching in `--text` reaching higher up the cloud), more rain (10 streaks per cloud), faster and slanted; a bolt in `--negative` (the site's overspend red) in one cloud flashes twice about every 7 s. Never more than 3 flashes a second, small area only (no full-screen flash).
- **Still** with effects off or reduced motion: clouds and rain drawn in place; in a storm the bolt is shown, not flashing, so the meaning stays. Paused in a hidden tab. `aria-hidden`, `pointer-events: none`; the facts behind a storm are already on the cards, so nothing is lost for screen readers.
- No storm while the data is loading or failed to load.
- No day/night for rain (the clock is a summer thing); same clouds all day.
- Rain ripples in the edit water: only Rainy, effects on, no reduced motion; about six drops a second across a wet card, smaller than a finger's ripple.

## Goals / non-goals / anti-goals
- Goals: a calm rainy header; a storm that appears exactly when one of the three rules holds and clears when it stops; rain on the edit water.
- Non-goals: budgets (F11), notifications, sound, other moods, a storm on other moods.
- Anti-goals: anything over the welcome text (the drift is clipped to the free area); per-frame JavaScript; harsh flashing; a storm the owner can't explain (it must follow the three rules exactly).

## Approaches
1. **Inline SVG + CSS (chosen),** same as the summer sky: cheap, sharp, easy to freeze.
2. Canvas redrawn every frame: rain needs many drops, but it keeps the CPU busy for a background. Rejected.
3. A server "storm" flag: new endpoint and a refetch for numbers the page already has; lags after paying. Rejected.

## Design
- `src/lib/storm.js` (pure, Node-checkable): `stormReasons({ bills, owed, summary, now }) → Array<'bill-late'|'client-late'|'overspent'>`; empty when any input is missing.
- `src/features/dashboard/useStorm.js`: `useStorm() → boolean` from `useBills()`, `useOwed()`, `useSummary()` (this month).
- `src/features/mood/useSkyArea.js`: the free-space measuring moved out of `SummerSky.jsx`, shared by both skies.
- `src/features/mood/RainySky.jsx` + `rain.css`: renders only on Rainy and calls `useStorm()` itself, so the storm queries run only on the Rainy mood.
- `water.js`: `createWaterFx({ glints, rain })`; `src/lib/sky.js` gets `rainOnWater({ mood, effects, reducedMotion })`.
- Docs: PRD as-built row, DESIGN motion line.

## Tests
- Node check for `stormReasons` (each rule alone, none, loading, boundary: exactly 7 days unpaid is not a storm, due today is not late, Saved exactly 0 is not a storm) and `rainOnWater`.
- Browser: Rainy shows clouds and drizzle; Sunny/Classic none; a late bill → storm; paying it → drizzle without reload; effects off → still; no overlap with text at 320/375/1280 px; idle has no JS frames; edit water on Rainy ripples without touching it, Classic stays calm.
- Frontend lint and build; summer sky checks still pass after the shared measuring move.
