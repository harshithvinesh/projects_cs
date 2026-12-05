// Autumn's Analytics page (spec: docs/superpowers/specs/2026-12-06-autumn-analytics-design.md). Pure, so it
// can be checked in Node: how each month's pressed leaf looks, the month panel's line, the best month,
// client rows and the heatmap's one-line insight. Amounts are paise, as the API sends them.

export const MONTH_ORDER = ['APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR'];
export const TREES = ['maple', 'ginkgo', 'oak', 'birch'];
const FULL_AT = 40; // % kept at which a leaf is fully coloured in
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SLOTS = ['late nights', 'early mornings', 'mornings', 'afternoons', 'evenings', 'nights'];

/** % of earnings kept; null when nothing came in or went out; −100 when only spending. */
export function keptPct(earnedPaise, spentPaise) {
  if (!earnedPaise && !spentPaise) return null;
  if (!earnedPaise) return -100;
  return Math.round(((earnedPaise - spentPaise) / earnedPaise) * 100);
}

/**
 * How month `index` (0 = April) looks in the notebook. `currentIndex` is this month's index for the
 * current FY, or 12 for a past FY (every month pressed).
 */
export function leafFor(month, { index, currentIndex }) {
  const tree = TREES[index % TREES.length];
  if (index > currentIndex) return { state: 'future', look: null, pct: null, fill: 0, tree };
  const pct = keptPct(month.earnedPaise, month.spentPaise);
  const look = pct === null ? null : pct < 0 ? 'dry' : 'leaf';
  const fill = pct === null ? 0 : Math.min(Math.max(pct, 0), FULL_AT) / FULL_AT;
  const state = index === currentIndex ? 'hanging' : pct === null ? 'empty' : 'pressed';
  return { state, look, pct, fill, tree };
}

/** The month panel's sentence. */
export function monthLine(pct, { isCurrent, nextMonthName } = {}) {
  let line;
  if (pct === null) line = 'Nothing recorded this month.';
  else if (pct < 0) line = 'You spent more than you earned this month.';
  else if (pct >= 25) line = 'One of your best months for keeping money.';
  else if (pct < 10) line = 'A thin month: most of what came in went out.';
  else line = 'A steady month.';
  return isCurrent ? `${line} This leaf is pressed into the page on 1 ${nextMonthName}.` : line;
}

/** The month with the highest % kept, or null when no month has numbers. */
export function bestMonth(months) {
  let best = null;
  months.forEach((m, index) => {
    const pct = keptPct(m.earnedPaise, m.spentPaise);
    if (pct !== null && (!best || pct > best.pct)) best = { index, pct };
  });
  return best;
}

/** Top 5 clients, then "N others", then "Other income"; a note when one client brings in ≥ 35%. */
export function clientRows(clientEarnings, otherIncomePaise, totalEarnedPaise) {
  const share = (paise) => (totalEarnedPaise > 0 ? Math.round((paise / totalEarnedPaise) * 100) : 0);
  const rows = clientEarnings.slice(0, 5).map((c) => ({ name: c.name, paise: c.earnedPaise, share: share(c.earnedPaise) }));
  const rest = clientEarnings.slice(5);
  if (rest.length) {
    const paise = rest.reduce((n, c) => n + c.earnedPaise, 0);
    rows.push({ name: `${rest.length} ${rest.length === 1 ? 'other' : 'others'}`, paise, share: share(paise) });
  }
  if (otherIncomePaise > 0) rows.push({ name: 'Other income', paise: otherIncomePaise, share: share(otherIncomePaise) });
  const top = clientEarnings[0];
  const note =
    top && share(top.earnedPaise) >= 35
      ? `${top.name} brings in ${share(top.earnedPaise)}% of what you earn. Worth keeping in mind if they slow down.`
      : null;
  return { rows, note };
}

/** "Most of your spending lands on Saturday evenings." from a 7 × 6 heat grid, or null when empty. */
export function heatInsight(heat) {
  let best = { v: 0, d: 0, s: 0 };
  heat.forEach((row, d) => row.forEach((v, s) => { if (v > best.v) best = { v, d, s }; }));
  return best.v > 0 ? `Most of your spending lands on ${WEEKDAYS[best.d]} ${SLOTS[best.s]}.` : null;
}
