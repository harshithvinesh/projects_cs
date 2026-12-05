// Rainy sky storm rules (spec: docs/superpowers/specs/2026-12-05-rainy-sky-design.md).
// A storm means money needs attention: a late bill, a client late paying, or an overspent month.
import { daysAgo, daysUntil } from './dates.js';

const CLIENT_LATE_DAYS = 7;

/**
 * Why the rainy sky should storm, in a fixed order; empty when nothing needs attention or the data
 * isn't loaded yet. `bills` from /bills, `owed` = unpaid consultations, `summary` = this month's.
 */
export function stormReasons({ bills, owed, summary, now = new Date() }) {
  if (!bills || !owed || !summary) return [];
  const reasons = [];
  if (bills.some((b) => !b.settled && !b.paidRecently && daysUntil(b.dueDate, now) < 0)) reasons.push('bill-late');
  if (owed.some((c) => daysAgo(c.date, now) > CLIENT_LATE_DAYS)) reasons.push('client-late');
  if (summary.savedPaise < 0) reasons.push('overspent');
  return reasons;
}
