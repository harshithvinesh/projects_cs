// Spring sky savings gauge (spec: docs/superpowers/specs/2026-12-05-spring-sky-design.md). Pure, so it can
// be checked in Node. How far the blossom branch has bloomed follows saved ÷ earned this month.

export const BLOSSOMS = 10;
export const LEAVES = 7;

/**
 * Stage, open blossoms, leaves and falling petals for this month's earned and spent (paise).
 * Under 0% saved: bare. 0–10%: buds and 2–5 leaves. 10–25%: blossoms open one by one. 25%+: full bloom.
 * No earnings: buds with no spending, bare with some. A missing summary counts as an empty month.
 */
export function bloomFor(summary) {
  const earned = summary?.earnedPaise ?? 0;
  const spent = summary?.spentPaise ?? 0;
  const saved = earned - spent;
  if (earned <= 0) {
    return spent > 0
      ? { stage: 'bare', open: 0, leaves: 0, falling: 0, rate: null }
      : { stage: 'buds', open: 0, leaves: 2, falling: 0, rate: null };
  }
  const rate = saved / earned;
  const pct = (saved * 100) / earned; // compared in whole numbers so the edges are exact
  if (saved < 0) return { stage: 'bare', open: 0, leaves: 0, falling: 0, rate };
  if (saved * 10 < earned) return { stage: 'buds', open: 0, leaves: Math.round(2 + (pct * 3) / 10), falling: 0, rate };
  if (saved * 4 < earned) {
    return { stage: 'opening', open: Math.round(((pct - 10) * (BLOSSOMS - 1)) / 15) + 1, leaves: LEAVES, falling: 2, rate };
  }
  return { stage: 'full', open: BLOSSOMS, leaves: LEAVES, falling: 7, rate };
}
