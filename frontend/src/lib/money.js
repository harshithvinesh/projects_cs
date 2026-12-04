// Money is integer paise everywhere except what the user sees and types.

const full = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

// 123456789 paise → "₹12,34,567.89"
export function formatINR(paise) {
  return full.format((paise ?? 0) / 100);
}

// Big numbers for stat tiles: ₹950 · ₹12.4K · ₹3.2L · ₹1.1Cr
export function formatINRCompact(paise) {
  const rupees = (paise ?? 0) / 100;
  const abs = Math.abs(rupees);
  const sign = rupees < 0 ? '−' : '';
  const fmt = (n, unit) => `${sign}₹${Number(n.toFixed(n < 100 ? 1 : 0))}${unit}`;
  if (abs >= 1e7) return fmt(abs / 1e7, 'Cr');
  if (abs >= 1e5) return fmt(abs / 1e5, 'L');
  if (abs >= 1e3) return fmt(abs / 1e3, 'K');
  return `${sign}₹${Math.round(abs)}`;
}

const METHOD_LABELS = { UPI: 'UPI', CARD: 'Card', CASH: 'Cash', NETBANKING: 'Net banking', OTHER: 'Other' };

export function formatMethod(method) {
  return METHOD_LABELS[method] || method;
}

// "1,250.50" or "1250.5" (what the user typed) → 125050. Returns null if not a valid amount.
export function rupeesToPaise(input) {
  const cleaned = String(input ?? '').replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const paise = Math.round(Number(cleaned) * 100);
  return paise > 0 ? paise : null;
}

// TDS a client at `rateBp` basis points (1000 = 10%) deducts from a fee, to the nearest paisa.
// Same rule as the backend (clients.service.js).
export function tdsFor(feePaise, rateBp) {
  return Math.round((feePaise * rateBp) / 10000);
}

// 25556 paise → "255.56"; 30000 → "300" (what goes back into an amount field).
export function paiseToInput(paise) {
  return (paise / 100).toFixed(2).replace(/\.00$/, '');
}

// Like rupeesToPaise, but 0 (or an empty field) is a valid amount: used for TDS.
export function rupeesToPaiseOrZero(input) {
  const cleaned = String(input ?? '').replace(/[₹,\s]/g, '');
  if (cleaned === '' || /^0+(\.0{1,2})?$/.test(cleaned)) return 0;
  return rupeesToPaise(cleaned);
}

// A TDS rate typed in % ("10", "7.5", "1.15") → basis points (1000, 750, 115).
// null unless it's 0–50 with at most 2 decimals. Parsed as text so 1.1 isn't lost to floating point.
export function percentToBp(input) {
  const m = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(String(input ?? '').trim());
  if (!m) return null;
  const bp = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return bp <= 5000 ? bp : null;
}
