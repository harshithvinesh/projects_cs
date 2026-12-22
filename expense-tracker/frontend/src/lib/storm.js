// Rainy sky storm rules (spec: docs/superpowers/specs/2026-12-05-rainy-sky-design.md).
// A storm means money needs attention: a late bill, a client late paying, or an overspent month.
import { daysAgo, daysUntil } from './dates.js';

const CLIENT_LATE_DAYS = 7;

/** True when a bill still needs paying (the Due & owed card's rule). A subscription that's turned off doesn't. */
export const billUnpaid = (b) => !b.settled && !b.paidRecently && !b.stoppedAt;

/**
 * The two "late" storm rules, in order: a bill past due, a session unpaid over 7 days. Empty while
 * either list is missing.
 */
export function lateReasons({ bills, owed, now = new Date() }) {
  if (!bills || !owed) return [];
  const reasons = [];
  if (bills.some((b) => billUnpaid(b) && daysUntil(b.dueDate, now) < 0)) reasons.push('bill-late');
  if (owed.some((c) => daysAgo(c.date, now) > CLIENT_LATE_DAYS)) reasons.push('client-late');
  return reasons;
}

/**
 * Why the rainy sky should storm, in a fixed order; empty when nothing needs attention or the data
 * isn't loaded yet. `bills` from /bills, `owed` = unpaid consultations, `summary` = this month's.
 */
export function stormReasons({ bills, owed, summary, now = new Date() }) {
  if (!bills || !owed || !summary) return [];
  const reasons = lateReasons({ bills, owed, now });
  if (summary.savedPaise < 0) reasons.push('overspent');
  return reasons;
}
