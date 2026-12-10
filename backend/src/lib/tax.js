// Income tax estimate for the income target (spec: docs/superpowers/specs/2026-12-10-income-target-design.md).
// New regime only, resident individual, professional income under the presumptive scheme
// (50% of gross receipts counted as income). An estimate, never tax advice.

// Figures checked on the Income Tax Department's own pages (stated there for FY 2025-26 / AY 2026-27):
//   https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1
//   https://www.incometax.gov.in/iec/foportal/help/individual-business-profession
// Marginal relief above the rebate limit and the ₹75 L presumptive receipts limit come from the
// Finance Acts (2025 and 2023); those pages don't state them. Add a new FY here when its rates are published.
const L = 100_000 * 100; // one lakh rupees in paise

const FY_TABLES = {
  '2025-26': {
    slabs: [
      { upToPaise: 4 * L, ratePct: 0 },
      { upToPaise: 8 * L, ratePct: 5 },
      { upToPaise: 12 * L, ratePct: 10 },
      { upToPaise: 16 * L, ratePct: 15 },
      { upToPaise: 20 * L, ratePct: 20 },
      { upToPaise: 24 * L, ratePct: 25 },
      { upToPaise: null, ratePct: 30 },
    ],
    rebateLimitPaise: 12 * L,
    rebateMaxPaise: 60_000 * 100,
    cessPct: 4,
  },
};

const RECEIPTS_LIMIT_PAISE = 75 * L;
const SURCHARGE_FROM_PAISE = 50 * L;
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const STEP = 10_000; // ₹100

function istYearMonth(date) {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() }; // month 0-11
}

// "2026-27" for the financial year (April–March, IST) containing `date`.
function fyOf(date) {
  const { year, month } = istYearMonth(date);
  const start = month >= 3 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

// Months left in the FY, this one included: April → 12, March → 1.
function fyMonthsLeft(date) {
  const { month } = istYearMonth(date);
  return 12 - ((month + 9) % 12);
}

const fyStart = (fy) => Number(fy.slice(0, 4));

// The table for `fy`, else the latest one before it (else the earliest we have).
function ratesFor(fy) {
  const keys = Object.keys(FY_TABLES).sort();
  const usable = keys.filter((k) => fyStart(k) <= fyStart(fy));
  const key = usable.length ? usable[usable.length - 1] : keys[0];
  return { fy: key, table: FY_TABLES[key] };
}

function slabTax(incomePaise, table) {
  let tax = 0;
  let from = 0;
  for (const { upToPaise, ratePct } of table.slabs) {
    const top = upToPaise == null ? incomePaise : Math.min(incomePaise, upToPaise);
    if (top > from) tax += ((top - from) * ratePct) / 100;
    if (upToPaise == null || incomePaise <= upToPaise) break;
    from = upToPaise;
  }
  return Math.round(tax);
}

// Slab tax, then the rebate (up to the limit) or marginal relief (just above it), then cess.
function incomeTax(incomePaise, table) {
  const slab = slabTax(incomePaise, table);
  const beforeCess = incomePaise <= table.rebateLimitPaise
    ? Math.max(0, slab - table.rebateMaxPaise)
    : Math.min(slab, incomePaise - table.rebateLimitPaise);
  return Math.round(beforeCess * (1 + table.cessPct / 100));
}

const presumptiveIncome = (receiptsPaise) => Math.round(receiptsPaise / 2);

// Smallest monthly billing X (to the nearest ₹100) that keeps `keepPaise` after tax, with the
// year projected as what's billed so far plus X for every month left.
function neededBilling({ keepPaise, fyBilledBeforePaise, monthsLeft, table }) {
  const year = (x) => fyBilledBeforePaise + x * monthsLeft;
  const rate = (x) => {
    const r = year(x);
    return r > 0 ? incomeTax(presumptiveIncome(r), table) / r : 0;
  };
  const kept = (x) => x * (1 - rate(x));
  let lo = Math.ceil(keepPaise / STEP);
  let hi = Math.ceil((3 * keepPaise) / STEP);
  if (kept(hi * STEP) < keepPaise) return { overLimit: true };
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (kept(mid * STEP) >= keepPaise) hi = mid;
    else lo = mid + 1;
  }
  const neededPaise = lo * STEP;
  const r = year(neededPaise);
  if (r > RECEIPTS_LIMIT_PAISE || presumptiveIncome(r) > SURCHARGE_FROM_PAISE) return { overLimit: true };
  return { neededPaise, ratePct: Math.round(rate(neededPaise) * 1000) / 10 };
}

module.exports = {
  FY_TABLES, RECEIPTS_LIMIT_PAISE, SURCHARGE_FROM_PAISE,
  fyOf, fyMonthsLeft, ratesFor, slabTax, incomeTax, presumptiveIncome, neededBilling,
};
