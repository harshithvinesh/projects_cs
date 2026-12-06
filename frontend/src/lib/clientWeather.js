// The client card's weather (F30): how this client is doing on payments, never an amount.
// 'calm': nothing owed · 'owed': a session still unpaid · 'late': a session unpaid for more than 7 days.
import { daysAgo } from './dates';

export const LATE_AFTER_DAYS = 7;

export function clientWeather(sessions, now = new Date()) {
  const unpaid = (sessions || []).filter((s) => s.status === 'UNPAID');
  if (!unpaid.length) return 'calm';
  return unpaid.some((s) => daysAgo(s.date, now) > LATE_AFTER_DAYS) ? 'late' : 'owed';
}
