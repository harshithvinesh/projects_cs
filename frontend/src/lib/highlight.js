// The highlighter on the week's biggest spend (demo: docs/design/mood-demos/six-more.html, idea 4).
// Plain functions, no React.
import { istDayKey, istWeekdayHour } from './dates';

const IST_MS = 5.5 * 3600 * 1000;
const DAY_MS = 86400000;

/** Monday 00:00 in India for the week `now` falls in, as epoch ms. */
export function istWeekStart(now = new Date()) {
  const [y, m, d] = istDayKey(now).split('-').map(Number);
  const { weekday } = istWeekdayHour(now);
  return Date.UTC(y, m - 1, d) - IST_MS - weekday * DAY_MS;
}

/**
 * rows: expenses as { id, date, amountPaise, isRefund }. Returns the id of the biggest one since Monday
 * (India time), ignoring refunds; on a tie the earlier in the list wins. null when there's none.
 */
export function biggestThisWeek(rows, now = new Date()) {
  const from = istWeekStart(now);
  let best = null;
  for (const r of rows) {
    if (r.isRefund || !(r.amountPaise > 0)) continue;
    const t = Date.parse(r.date);
    if (t < from || t > now.getTime()) continue;
    if (!best || r.amountPaise > best.amountPaise) best = r;
  }
  return best ? best.id : null;
}
