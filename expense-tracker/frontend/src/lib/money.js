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
