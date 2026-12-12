// No-spend doodles (demo: docs/design/mood-demos/six-more.html, idea 6): this month as a calendar for the
// "When you spend" card. A day with nothing spent gets a doodle in the mood's shape instead of a shaded
// square, and no-spend days side by side in a week are linked by a chain. Plain functions, no React.
import { istDayKey } from './dates';

// One doodle per mood, drawn around (0, 0) in a box about 20 units wide.
export const DOODLES = {
  RAINY: 'M0,-8 C4,-3 6,0 6,3 A6,6 0 0 1 -6,3 C-6,0 -4,-3 0,-8 Z',
  SUNNY: 'M0,-4 A4,4 0 1 1 0,4 A4,4 0 1 1 0,-4 M0,-10 V-7 M0,7 V10 M-10,0 H-7 M7,0 H10 M-7,-7 L-5,-5 M5,5 L7,7 M7,-7 L5,-5 M-5,5 L-7,7',
  SPRING: 'M0,-2 C-3,-9 3,-9 0,-2 C7,-6 8,0 1,0 C7,5 2,9 0,2 C-2,9 -7,5 -1,0 C-8,0 -7,-6 0,-2 Z',
  AUTUMN: 'M-7,7 C-8,-3 -1,-8 8,-8 C8,1 2,8 -7,7 Z M-7,7 L3,-3',
  WINTER: 'M0,-9 V9 M-7.8,-4.5 L7.8,4.5 M-7.8,4.5 L7.8,-4.5 M-2,-7 L0,-5 L2,-7 M-2,7 L0,5 L2,7',
  NIGHT: 'M2,-8 A8,8 0 1 0 8,3 A6,6 0 1 1 2,-8 Z',
  CLASSIC: 'M0,-9 L2.4,-2.8 9,-2.8 3.7,1.1 5.6,7.6 0,3.8 -5.6,7.6 -3.7,1.1 -9,-2.8 -2.4,-2.8 Z',
};

/**
 * rows: expenses as { date, amountPaise } (any span; only this month is used, the earliest one decides
 * where the record starts). Returns { year, month (1–12), today, firstCol (Monday = 0), days, streak, noneCount }.
 * Each day: { day, key, spentPaise, level 0–4, kind, chain } where kind is
 *   'none'   a finished day with nothing spent (doodle)
 *   'spent'  something went out (shaded by level)
 *   'today'  today, nothing spent so far (a faint doodle)
 *   'future' not here yet
 *   'before' before the first expense on record, when that falls this month (left blank, not counted)
 * and chain is true when the next day sits beside it in the same week and both are 'none'.
 * streak: finished no-spend days in a row up to yesterday.
 */
export function noSpendMonth(rows, now = new Date()) {
  const todayKey = istDayKey(now);
  const [year, month, today] = todayKey.split('-').map(Number);
  const prefix = todayKey.slice(0, 8);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstCol = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;

  const byDay = new Map();
  let earliest = null;
  for (const r of rows) {
    const key = istDayKey(r.date);
    if (!earliest || key < earliest) earliest = key;
    if (key.startsWith(prefix)) byDay.set(key, (byDay.get(key) || 0) + r.amountPaise);
  }
  const startDay = earliest && earliest.startsWith(prefix) ? Number(earliest.slice(8)) : 1;
  const max = Math.max(0, ...byDay.values());

  const days = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${prefix}${String(day).padStart(2, '0')}`;
    const spentPaise = byDay.get(key) || 0;
    let kind;
    if (day > today) kind = 'future';
    else if (spentPaise > 0) kind = 'spent';
    else if (day < startDay) kind = 'before';
    else kind = day === today ? 'today' : 'none';
    const level = spentPaise === 0 ? 0 : spentPaise <= max * 0.25 ? 1 : spentPaise <= max * 0.5 ? 2 : spentPaise <= max * 0.75 ? 3 : 4;
    days.push({ day, key, spentPaise, level, kind, chain: false });
  }
  for (let i = 0; i < days.length - 1; i += 1) {
    const sameWeek = (firstCol + i) % 7 !== 6;
    days[i].chain = sameWeek && days[i].kind === 'none' && days[i + 1].kind === 'none';
  }
  let streak = 0;
  for (let i = today - 2; i >= 0 && days[i].kind === 'none'; i -= 1) streak += 1;
  const noneCount = days.filter((d) => d.kind === 'none').length;
  return { year, month, today, firstCol, days, streak, noneCount };
}
