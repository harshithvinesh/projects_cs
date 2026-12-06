// Autumn study desk (spec: docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md). Pure, so it can
// be checked in Node. The iced latte is the budget left this month; the sticky note is the next to-do due.
import { istDayKey } from './dates.js';

const LINES = {
  full: "locked in. latte's still full",
  half: 'half a latte, half the syllabus',
  ice: 'running on ice cubes + vibes',
  out: "budget's out. library water it is",
};

/** Latte level (0..1), whole % left and the bubble line for committed ÷ budget. No ratio = a full glass. */
export function latteFor(ratio) {
  const used = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  const left = 1 - used;
  const pctLeft = Math.round(left * 100);
  const line = pctLeft >= 50 ? LINES.full : pctLeft >= 20 ? LINES.half : pctLeft >= 1 ? LINES.ice : LINES.out;
  return { left, pctLeft, line };
}

const WINDOW_DAYS = 14;
const MAX_TITLE = 12;
const dayNumber = (key) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000;

/** "{title} · in Nd" / "· today" / "· late" for the earliest open to-do due within 14 IST days; else "plan ur week". */
export function nextDueNote(tasks, now = new Date()) {
  const today = dayNumber(istDayKey(now));
  let best = null;
  for (const task of tasks ?? []) {
    if (task.done || !task.dueDate) continue;
    const days = dayNumber(istDayKey(task.dueDate)) - today;
    if (days > WINDOW_DAYS) continue;
    if (!best || days < best.days) best = { task, days };
  }
  if (!best) return 'plan ur week';
  const title = best.task.title.length > MAX_TITLE ? `${best.task.title.slice(0, MAX_TITLE)}…` : best.task.title;
  const when = best.days < 0 ? 'late' : best.days === 0 ? 'today' : `in ${best.days}d`;
  return `${title} · ${when}`;
}
