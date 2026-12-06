// Winter aurora camp (spec: docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md). Pure, so it can
// be checked in Node. The northern lights follow saved ÷ earned this month.

export const WISHES = [
  'manifesting 40% saved',
  'wish granted: no impulse buys',
  'universe said: chill on swiggy',
  'manifesting a fat invoice',
];

const MIN = 0.15;

/** Stage, ribbon strength (0..1) and bubble line for this month's earned and spent (paise). */
export function auroraFor(summary) {
  const earned = summary?.earnedPaise ?? 0;
  const spent = summary?.spentPaise ?? 0;
  if (earned <= 0) {
    return spent > 0
      ? { stage: 'clouds', strength: 0, line: "aurora's on break (overspent)" }
      : { stage: 'faint', strength: MIN, line: 'quiet sky. log something?' };
  }
  const saved = earned - spent;
  if (saved < 0) return { stage: 'clouds', strength: 0, line: "aurora's on break (overspent)" };
  const pct = (saved * 100) / earned;
  const strength = MIN + (1 - MIN) * (Math.min(pct, 40) / 40);
  if (saved * 10 < earned) return { stage: 'faint', strength, line: "faint glow. it's a start" };
  if (saved * 4 < earned) return { stage: 'glow', strength, line: "the sky's glowing up" };
  return { stage: 'full', strength, line: 'main character sky rn' };
}
