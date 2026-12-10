import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ratesFor, slabTax, incomeTax, presumptiveIncome, fyOf, fyMonthsLeft, neededBilling } = require('./tax.js');

const L = (lakh) => Math.round(lakh * 100_000 * 100);
const t = ratesFor('2025-26').table;

describe('tax estimate (new regime)', () => {
  it('nil up to 4 L and at 12 L (rebate)', () => {
    expect(incomeTax(L(4), t)).toBe(0);
    expect(incomeTax(L(12), t)).toBe(0);
  });
  it('13 L pays slab tax plus 4% cess', () => {
    expect(slabTax(L(13), t)).toBe(75_000 * 100);
    expect(incomeTax(L(13), t)).toBe(78_000 * 100);
  });
  it('marginal relief just above 12 L', () => {
    expect(incomeTax(L(12.5), t)).toBe(52_000 * 100);
  });
  it('presumptive income is half the receipts', () => expect(presumptiveIncome(L(20))).toBe(L(10)));
  it('fyOf and fyMonthsLeft use IST', () => {
    expect(fyOf(new Date('2026-03-31T19:00:00Z'))).toBe('2026-27');
    expect(fyOf(new Date('2026-03-31T18:00:00Z'))).toBe('2025-26');
    expect(fyMonthsLeft(new Date('2026-04-10T06:00:00Z'))).toBe(12);
    expect(fyMonthsLeft(new Date('2027-03-10T06:00:00Z'))).toBe(1);
  });
  it('an FY without a table uses the latest earlier one', () => {
    expect(ratesFor('2030-31').fy).toBe('2025-26');
    expect(ratesFor('2026-27').fy).toBe('2025-26');
  });
  it('no tax when the projected year stays under the rebate', () => {
    const r = neededBilling({ keepPaise: L(0.5), fyBilledBeforePaise: 0, monthsLeft: 12, table: t });
    expect(r.neededPaise).toBe(L(0.5));
    expect(r.ratePct).toBe(0);
  });
  it('a bigger target never needs less billing', () => {
    const a = neededBilling({ keepPaise: L(2), fyBilledBeforePaise: L(10), monthsLeft: 6, table: t });
    const b = neededBilling({ keepPaise: L(2.5), fyBilledBeforePaise: L(10), monthsLeft: 6, table: t });
    expect(b.neededPaise).toBeGreaterThanOrEqual(a.neededPaise);
    expect(a.neededPaise % 10_000).toBe(0);
  });
  it('needs more than the target once tax applies', () => {
    const r = neededBilling({ keepPaise: L(2), fyBilledBeforePaise: L(30), monthsLeft: 6, table: t });
    expect(r.neededPaise).toBeGreaterThan(L(2));
    expect(r.ratePct).toBeGreaterThan(0);
    const keptBack = r.neededPaise * (1 - r.ratePct / 100);
    expect(keptBack).toBeGreaterThanOrEqual(L(2) * 0.999);
  });
  it('over the receipts limit gives overLimit', () => {
    expect(neededBilling({ keepPaise: L(10), fyBilledBeforePaise: L(70), monthsLeft: 2, table: t })).toEqual({ overLimit: true });
  });
  it('judges the limit on the billing actually needed', () => {
    expect(neededBilling({ keepPaise: L(1), fyBilledBeforePaise: L(50), monthsLeft: 2, table: t }).overLimit).toBeUndefined();
  });
});
