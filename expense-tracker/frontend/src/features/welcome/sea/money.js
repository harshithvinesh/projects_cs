// The made-up money that falls into the welcome sea. Whole rupees: nothing here is real data.
import { clamp } from './math.js';

export const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const signed = (n) => `${n > 0 ? '+' : '−'}${inr(Math.abs(n))}`;

// How big a splash is: ₹10 → 0, ₹1,00,000 → 1 (log scale, so chai barely shows and rent rocks the boat).
export const splash = (amount) => clamp((Math.log10(Math.abs(amount)) - 1) / 4);
export const SPLURGE = 0.93; // from here the boat flips and the piggy bank breaks

export const OPENING = [
  [6500, 'Kavya, session'],
  [-2400, 'Electricity'],
  [9000, 'Meera, session'],
  [-349, 'Samosa run'],
  [-5200, 'Train home'],
  [12000, 'Invoice paid'],
].map(([amount, label]) => ({ amount, label }));

export const FALLING = [
  [3000, 'Meera, session'],
  [-40, 'Cutting chai'],
  [-299, 'Recharge'],
  [6500, 'Kavya, session'],
  [-18000, 'Rent'],
  [-240, 'Auto'],
  [-1899, 'Backpack'],
  [1500, 'Arjun, session'],
  [-620, 'Dinner out'],
  [12000, 'Invoice paid'],
];

const NAMES = [
  [45, 'Cutting chai'],
  [180, 'Auto ride'],
  [600, 'Recharge'],
  [2500, 'Dinner out'],
  [9000, 'New shoes'],
  [32000, 'Rent'],
  [75000, 'New phone'],
  [Infinity, 'Laptop you “needed”'],
];
export const nameFor = (amount) => NAMES.find(([under]) => amount < under)[1];

// Press and hold: ₹10 at once, ₹1,00,000 after 2.3 s, always a round-looking number.
export function heldAmount(seconds) {
  const raw = 10 ** (1 + 4 * clamp(seconds / 2.3) ** 0.9);
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(raw) + 1e-9) - 1);
  return Math.round(raw / unit) * unit;
}

// Which splashes the chart shows: the visitor's own last few, then the latest others, in order.
export function chartEntries(log, most) {
  const mine = log.filter((d) => d.mine).slice(-Math.min(4, most - 1));
  const rest = log.filter((d) => !d.mine).slice(-(most - mine.length));
  return log.filter((d) => mine.includes(d) || rest.includes(d));
}

export function story(log) {
  const mine = log.filter((d) => d.mine);
  if (!mine.length) return 'The splash settles, and every rupee has its place.';
  const total = mine.reduce((sum, d) => sum - d.amount, 0);
  return `You just dropped ${inr(total)} in ${mine.length === 1 ? 'one ripple' : `${mine.length} ripples`}. It’s already on the page.`;
}
