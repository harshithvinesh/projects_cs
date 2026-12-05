# Classic window (F30, Classic mood): the three skies in one drawing

Status: approved by the owner from a clickable demo (Dec 2026, "yes build it"). Demo:
`docs/design/mood-demos/classic-window.html`.

## Why

Sunny, Rainy and Spring each have a sky beside the Overview's welcome text; Classic (the default
mood) had none. The owner asked for a surprise built from the recent work on the other three. Classic
gets a window that brings them together, in Classic's own look: ink and paper only.

## What it is

On the Classic mood, an ink-drawn window sits in the free space beside the welcome text: a frame with
a cross bar, a sill, a curtain tied back on the left, flat rooftops outside and a potted plant on the
sill. Three things in it follow real data, each the same rule as an existing sky:

| Part | Follows | Rule (same as) |
|---|---|---|
| The light outside | India time | Summer sky's clock (`skyAt`): the sun crosses the window from 06:00 to 18:30, sinking and getting smaller from 16:30; from 18:30 to 06:00 the moon in its real phase crosses it, with a few stars |
| The weather | the month's budget | Rainy sky's step (`useWeather`): **sun** clear, **cloud** a big cloud over the sun (60%), **rain** drizzle and drops running down the glass (80%), **storm** darker clouds, slanted rain and a bolt (over 100%, a bill past due or a client late paying) |
| The plant on the sill | saved ÷ earned this month | Spring sky's stage (`bloomFor`): **bare** a bare stick, **buds** a stem, 2 to 5 leaves and a bud, **opening** all 7 leaves and 1 to 3 flowers, **full** 3 flowers and 2 falling petals |

While data loads or fails: weather **sun**, plant **buds** (the same fallbacks as Rainy and Spring).

## Look

- Ink and paper only, like Classic itself: lines in `--text`, hatching in `--text-muted`, fills in
  `--surface` / `--bg`; clouds `--surface`, `--chip` (dark) or `--faint` (light) in a storm. The bolt is
  the one colour, `--negative`, because Classic keeps red for overspend.
- Sun: the Rainy sky's ink sun (disc and 22 alternating rays, outlined, hatched lower right).
  Moon: lit part in `--text`, dark part faint, in the real phase.
- Clouds: the Rainy sky's ink cloud outlines (`inkCloud.js`) with pen hatching under them.
- Size: the drawing (360 × 250) is fitted to the free area, right-aligned, up to the area's height;
  nothing if it would be under 150 px wide. It never sits behind text (`useSkyArea`).

## Motion

Sun rays breathe (5 s), clouds drift, rain falls, drops slide down the glass in rain and storm, the
bolt flashes twice about every 7 s, the curtain and plant sway slightly, leaves and flowers grow in
with a small overshoot, petals fall at full bloom. Transform and opacity only. Still with effects off
or reduced motion (the bolt then shows without flashing); paused in a hidden tab. The clock ticks
once a minute.

## Approaches considered

1. **A window bringing the three skies together (chosen):** reuses rules the owner already knows, and
   Classic's ink-only look keeps it calm.
2. An ink copy of the owner's video (globe with orbits): rejected by the owner in favour of a surprise.
3. A sky of its own with a new meaning: more to learn for a default mood that should stay quiet.

## Left to the builder

The scene helper `windowScene` in `frontend/src/lib/classicWindow.js` is pure and checked in Node.
