import { formatINR } from './money.js';

// F10 trades. Quantities are thousandths of a unit, money is paise; the server works out profit (backend/src/lib/trades.js).

export const KINDS = { STOCK: 'Stock', FUND: 'Fund', ETF: 'ETF', GOLD: 'Gold', OTHER: 'Other' };

/** "1,250.5" → 1250500. null unless it's above zero with at most 3 decimals. */
export function unitsToMilli(input) {
  const m = /^(\d+)(?:\.(\d{1,3}))?$/.exec(String(input ?? '').replace(/[,\s]/g, ''));
  if (!m) return null;
  return Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0')) || null;
}

export const formatUnits = (milli) => (milli / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 });

/** Whole rupees, for amounts that are worked out. */
export const roundINR = (paise) => formatINR(Math.round(paise / 100) * 100);

const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');
export const signedINR = (paise) => {
  const whole = Math.round(paise / 100) * 100;
  return `${sign(whole)}${formatINR(Math.abs(whole))}`;
};

/** A gain as a share of what was put in: "+5%". null with nothing put in. */
export function percentOf(gain, invested) {
  if (!invested) return null;
  const pct = Math.round((gain / invested) * 1000) / 10;
  return `${sign(pct)}${Math.abs(pct).toLocaleString('en-IN')}%`;
}

/** What the money is in: [{ kind, valuePaise, share }] with share in %, biggest first. */
export function mixOf(holdings) {
  const total = holdings.reduce((n, h) => n + h.valuePaise, 0);
  return Object.keys(KINDS)
    .map((kind) => ({ kind, valuePaise: holdings.reduce((n, h) => n + (h.kind === kind ? h.valuePaise : 0), 0) }))
    .filter((m) => m.valuePaise > 0)
    .map((m) => ({ ...m, share: Math.round((m.valuePaise / total) * 100) }))
    .sort((a, b) => b.valuePaise - a.valuePaise);
}
