# Autumn study desk and Winter aurora camp (F30, Autumn and Winter skies)

Status: picked by the owner on 6 Dec 2026 from the demo `docs/design/mood-demos/autumn-winter-genz.html`
(cards 2 and 6, tagged "your pick"; "Yes, plan it").

## Intent

Autumn and Winter were the only moods with no sky beside the Overview's welcome text, just the short
leaves or snow effect on open. The owner found that unimpressive and asked for something younger users
would enjoy: a scene with a little life in it, short casual lines, and something to tap, while still
saying something true about the month's money. Five earlier rounds (Autumn trees and branch, Winter
snowman, cabin, pixel art) missed. These two were picked from six.

## Autumn: the study desk, exam szn

A lo-fi study desk the week before exams, drawn in the app's ink, paper and flat style with Autumn's
tint (`--tint`), drawing box 400 × 230.

- **Window:** four panes; outside, low hills, a pale low sun and a tree whose leaf clumps are tint, mixed
  and dry. Leaves keep falling past the panes (clipped to the window).
- **Wall:** two sticky notes. The yellow one shows the **next open to-do with a due date in the next 14
  days** ("{title} · in 6d", "· today", "· late"; title cut to 12 characters with "…"). With none it reads
  "plan ur week". The second always says "u got this".
- **Desk:** a lamp with a warm cone of light, two textbooks with the **beanie cat asleep** on top (floating
  "z"), an open notebook with a pencil scribbling, and an **iced latte**.
- **The gauge: the latte is the budget left this month.** It uses the same `ratio` as the Budget card and
  the Rainy sky (`useBudgetNumbers`: spent plus bills still due ÷ budget; without a budget spent ÷ earned),
  so it follows the budget slider while editing. Level = `1 − ratio`, between 0 and 1. No budget and no
  earnings (`ratio` null): a full glass. The sleeve shows the % left; never an amount.
- **Speech bubble** (from the cat's side), by % left:

  | % left | Line |
  |---|---|
  | 50 and up, or no ratio | locked in. latte's still full |
  | 20 to 49 | half a latte, half the syllabus |
  | 1 to 19 | running on ice cubes + vibes |
  | 0 or over budget | budget's out. library water it is |

- **Tap the scene:** a sip (the level dips for a moment, bubbles up the straw, the ice clinks), a gust blows
  six leaves off the tree, and the bubble says "*sip* ok, one more chapter" for 2.2 s. The cat stays asleep.

## Winter: the aurora camp

A tent under the northern lights in a rounded night panel (always night: it's a camp), with Winter's tint
for the aurora, drawing box 400 × 230.

- Stars, flat ink mountains with snow caps, a snowy ground, a small tent with a warm doorway and a little
  stargazer in a tint beanie.
- **The gauge: saved ÷ earned this month** (`useSummary`, like the Spring sky).

  | Saved this month | Sky | Line |
  |---|---|---|
  | spent more than earned | clouds, no aurora | aurora's on break (overspent) |
  | no earnings and no spending | faint aurora | quiet sky. log something? |
  | 0 to 9% | faint aurora | faint glow. it's a start |
  | 10 to 24% | glowing | the sky's glowing up |
  | 25% and up | full, tallest at 40% | main character sky rn |

  Strength = 0.15 + 0.85 × min(saved %, 40) ÷ 40 sets the ribbons' height and opacity.
- **Tap the sky:** a shooting star and a wish for 2.6 s, picked in turn from: "manifesting 40% saved",
  "wish granted: no impulse buys", "universe said: chill on swiggy", "manifesting a fat invoice".

## Shared rules (same as the other skies)

- Shown only on its mood (`AUTUMN`, `WINTER`), in the free space from `useSkyArea`, right-aligned, as big as
  the room allows; hidden when narrower than 150 px. The speech bubble is hidden when narrower than 260 px.
- Motion is transform and opacity only (CSS keyframes; the aurora ribbons slide and breathe with CSS, no
  per-frame JavaScript). Still with effects off or reduced motion; paused in a hidden tab. Taps still change
  the bubble when still, without the animation.
- The scene is decorative (`aria-hidden`); the tap is a mouse/touch extra, and everything it shows is
  already in the bubble or elsewhere on the Overview. Loading or errors show the calm state (full latte,
  faint aurora) with no bubble.
- The open effects (drifting leaves, snowfall) stay as they are.

## Non-goals

No backend or API change; no amounts on either scene; no new dependency; Autumn's Analytics page is
unchanged.

## Approaches considered

1. **Hand-drawn SVG components like the other skies (chosen):** small pure helpers for the numbers, an SVG
   component per mood, CSS for motion. Matches Spring, Classic and Night owl, cheap to run.
2. Canvas with a frame loop for the aurora and falling leaves: smoother, but a constant per-frame cost on
   the Overview and different from every other sky.
3. Lottie or video loops: needs a new dependency and can't follow the numbers.

## Left to the builder

Exact coordinates come from the demo (`autumn-winter-genz.html`, objects `A2` and `W3`); they may be
tidied as long as the scene reads the same.
