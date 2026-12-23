import { istDayKey } from './dates.js';

// Loan maths (F32), all in paise. The same rules are in backend/src/lib/loan.js: change both.

// What the interest rate makes the EMI, to the nearest rupee like banks do.
export function emiFor(amountPaise, rateBp, months) {
  const r = rateBp / 120000;
  return Math.round((r ? (amountPaise * r) / (1 - (1 + r) ** -months) : amountPaise / months) / 100) * 100;
}

// One row per EMI: { pay, interest, left }. The last one settles whatever is left.
// extra = { from, once, monthly }: money on top from row `from` on, straight off the loan.
export function schedule({ amountPaise, rateBp, months, emiPaise }, extra) {
  const rows = [];
  let left = amountPaise;
  for (let i = 0; left > 0 && i < months; i += 1) {
    if (i === extra?.from) left -= Math.min(left, extra.once ?? 0);
    if (left <= 0) break;
    const interest = Math.round((left * rateBp) / 120000);
    const due = i === months - 1 ? left + interest : Math.min(left + interest, emiPaise);
    const pay = i >= extra?.from ? Math.min(left + interest, due + (extra.monthly ?? 0)) : due;
    left += interest - pay;
    rows.push({ pay, interest, left });
  }
  return rows;
}

export const interestOf = (rows, from = 0) => rows.slice(from).reduce((sum, r) => sum + r.interest, 0);

const monthYear = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', year: 'numeric' });

// "Mar 2027": the month `n` after (or before) a due date.
export function monthsFrom(iso, n) {
  const [y, m] = istDayKey(iso).split('-').map(Number);
  return monthYear.format(new Date(Date.UTC(y, m - 1 + n, 15)));
}
