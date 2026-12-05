// Monthly budget weather (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md). Pure, so it
// can be checked in Node. The Budget card and the Rainy sky both read these, so they always agree.
import { periodBounds } from './dates.js';
import { billUnpaid } from './storm.js';

export const STEPS = ['sun', 'cloud', 'rain', 'storm'];

/** Spent this month plus bills still unpaid and due by the end of this IST month (late ones too). */
export function committedPaise({ spentPaise, bills, now = new Date() }) {
  if (!bills) return spentPaise;
  const end = Date.parse(periodBounds('month', now).to);
  return bills.reduce((sum, b) => (billUnpaid(b) && Date.parse(b.dueDate) < end ? sum + b.amountPaise : sum), spentPaise);
}

/**
 * How far into the budget the month is (1 = exactly the budget). Without a budget, spent ÷ earned;
 * null when there's neither a budget nor any earnings.
 */
export function budgetRatio({ budgetPaise, committedPaise: committed, spentPaise, earnedPaise }) {
  if (budgetPaise) return committed / budgetPaise;
  return earnedPaise > 0 ? spentPaise / earnedPaise : null;
}

/** Under 60% sun, under 80% cloud, up to 100% rain, over 100% storm. */
export function stepFor(ratio) {
  if (ratio === null || ratio === undefined || ratio < 0.6) return 'sun';
  if (ratio < 0.8) return 'cloud';
  return ratio <= 1 ? 'rain' : 'storm';
}

/** The sky's step: the budget's, raised to storm by a late bill or a client late paying. */
export function skyStep({ ratio, lateBill, lateClient }) {
  return lateBill || lateClient ? 'storm' : stepFor(ratio);
}
