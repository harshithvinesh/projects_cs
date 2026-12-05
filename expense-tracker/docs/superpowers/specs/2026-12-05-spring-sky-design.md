# Spring sky (F30, Spring mood): a savings gauge

Status: approved by the owner from a clickable demo (Dec 2026, "Yes, build it").

## Why

The Sunny and Rainy moods each have a sky beside the Overview's welcome text; Spring had only its
short petal effect. The Rainy sky shows how the month is going against the budget. Spring should
show the other side of the month, **how much of what came in is being kept**, in a way that feels
like the mood's line, "Fresh starts and new plans".

## What it is

On the Spring mood, an ink-drawn blossom branch reaches in from the top right of the free space
beside the welcome text. How far it has bloomed follows **saved ÷ earned this month** (the same
`savedPaise` and `earnedPaise` as the Saved card, for this month in India time, whatever period the
Overview filter shows):

| Saved ÷ earned | Stage | What you see |
|---|---|---|
| under 0% (spent more than earned) | bare | the branch, twigs and every other bud, closed; no leaves |
| 0% to under 10% | buds | all buds (pale blush, green sepals), 2 to 5 leaves |
| 10% to under 25% | opening | blossoms open one by one (1 of 10 at 10%, all 10 just below 25%), all 7 leaves, 2 petals falling |
| 25% and over | full | all 10 blossoms, 7 falling petals, a small butterfly hovering below the branch |

No earnings this month: with no spending either it shows **buds** (a fresh month); with spending
it shows **bare**. While the summary loads or fails it shows **buds**.

## Look

- Same ink style as the other skies: branch and twigs in `--text` (2.6 px main, 1.5 px twigs) with
  `--text-muted` pen hatching under the main branch; leaves and sepals in the mood's `--tint` with an
  ink outline.
- Blossoms: five petals with a notch, a blush centre and tint stamens. Dark theme: chalk-white
  petals (`#f4efe9`) outlined in `--bg`; light theme: white petals outlined in `--text`. Blush
  `#e9c9cf` dark / `#f2d6db` light. These three are the sky's only colour values of its own.
- Size: the branch drawing (480 × 220) is fitted to the free area, right-aligned, up to the area's
  height; no branch if it would be under 120 px wide. It never sits behind text (`useSkyArea`).

## Motion

- The branch sways about ±1.3° around its top-right anchor (9 s, alternate).
- Changing stage: blossoms open with a small overshoot (1.3 s), buds and leaves scale in or out
  (1.2–1.4 s). Transform and opacity only.
- Falling petals drift down and left with a flutter (9–15 s each, out of step), clipped to the sky.
- The butterfly flaps (0.32 s) and wanders a few px (7 s).
- Still with effects off or reduced motion (no falling petals then); paused in a hidden tab.

## Not in this change

- Edit-layout water stays as it is for Spring (no petals on the water).
- No new API: the summary endpoint already returns `earnedPaise`, `spentPaise` and `savedPaise`.

## Approaches considered

1. **Savings gauge (chosen):** mirrors Rainy's budget gauge, rewards saving, uses data already loaded.
2. Decorative only (like Sunny): simpler, but the owner liked the sky meaning something.
3. Bloom by budget left: would duplicate the Rainy sky's signal.
