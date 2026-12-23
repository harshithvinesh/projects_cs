import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const { emiFor, schedule } = createRequire(import.meta.url)('./loan.js');

// The same numbers are checked in frontend/src/lib/loan.test.js, so the two copies can't drift apart.
describe('loan maths (F32)', () => {
  it('works out the EMI to the rupee and settles the rest in the last one', () => {
    const emi = emiFor(6000000, 1400, 12);
    expect(emi).toBe(538700);
    const rows = schedule({ amountPaise: 6000000, rateBp: 1400, months: 12, emiPaise: emi });
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({ pay: 538700, interest: 70000, left: 5531300 });
    expect(rows[11]).toMatchObject({ pay: 538991, left: 0 });
    expect(rows.reduce((s, r) => s + r.interest, 0)).toBe(464691);
  });

  it('handles 0% and always pays back exactly the loan', () => {
    expect(emiFor(3000000, 0, 6)).toBe(500000);
    for (const [amountPaise, rateBp, months] of [[3000000, 0, 7], [100000, 1200, 360], [2000000000, 860, 240], [9500000, 1150, 36]]) {
      const rows = schedule({ amountPaise, rateBp, months, emiPaise: emiFor(amountPaise, rateBp, months) });
      expect(rows.at(-1).left).toBe(0);
      expect(rows.reduce((s, r) => s + r.pay - r.interest, 0)).toBe(amountPaise);
    }
  });
});
