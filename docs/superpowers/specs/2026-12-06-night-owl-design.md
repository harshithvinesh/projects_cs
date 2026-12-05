# Night owl sky: the night watch (F30, Night owl)

Status: approved by the owner on 6 Dec 2026 from the demo `docs/design/mood-demos/night-owl.html` ("Yes, build it").

## Intent

Night owl's line is "I do my best thinking late." Late is also when the small "just one more thing" buys
happen. The Night owl sky keeps a gentle eye on **what you buy late at night**, the one thing none of the
other skies show (Sunny: time of day, Rainy: budget, Spring: savings, Classic: all three).

## What it shows

An ink owl on a branch in the free space beside the Overview's welcome text, drawn like the other skies
(ink, paper and hatching; never pixel art). A paper lantern hangs from the branch; the moon and stars sit
above. Night owl's tint (`--tint`) is used only for the lantern's glow and the "hoo".

- **The gauge:** expenses dated 22:00 to 04:00 India time in the last 30 days. Each is a **moth**, up to six.
- **The owl:** none: content, heavy eyelids. One or two: watching the moths, head turning. Three to
  five: eyes wide. Six or more: ear tufts up, feathers puffed.
- **Tonight:** an expense since the latest 22:00, while it is still 22:00 to 04:00: a soft "hoo hoo".
- **Time (the Summer sky's clock, `skyAt`):** at night (18:30 to 06:00) the moon in its real phase,
  twinkling stars, the lantern lit and the moths flying round it. By day the owl sleeps (closed eyes, a few
  "z"), the lantern is out, the moon is faint and the moths rest on the branch, so the count still shows.
- Never shows an amount, never scolds, never reacts to anything else.

## Goals, non-goals

- Goals: same placement, sizing and motion rules as the Classic window (`useSkyArea`, right-aligned, hidden
  when narrower than 150 px, paused in a hidden tab, still with effects off or reduced motion).
- Non-goals: no new API or backend change (uses `useSpendTimes`, the *When you spend* heatmap's 90-day
  expense times); no settings for the hours; no sound.
- Anti-goals: anything that reads as a telling-off (red, warnings, numbers on the drawing).

## Approaches

1. **Owl and moths on late-night buys (picked).** Uses data the app already loads, and gives Night owl a
   meaning of its own.
2. Owl that only follows the time of day. Pretty, but tells you nothing; every other sky is a gauge.
3. Owl on the budget or savings. Repeats Rainy and Spring.

## How it is built

- `frontend/src/lib/nightOwl.js` (pure, checked in Node): `isLateNight(iso)`, `nightWatch(rows, now)` →
  `{ count, moths, watch: 'content' | 'watching' | 'wide' | 'puffed', tonight }`, `owlScene({ sky, watch })`
  and `owlBox(area)`.
- `frontend/src/features/mood/NightOwlSky.jsx` + `night.css`: renders only when the mood is `NIGHT`.
- Mounted after `<ClassicSky />` in `DashboardPage.jsx`; `.night-sky` joins the `.ov-head` exclusion.
- While the spend times are loading or fail, the owl shows with no moths (calm), as if the count were 0.

## Left to the builder

Exact drawing coordinates and timings (start from the demo).
