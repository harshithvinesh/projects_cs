import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { monthsLeft, planFor, statusFor, present, totalsFor } = require('./plannedBuys');

const R = (rupees) => rupees * 100;
const item = (over = {}) => ({
  id: 'a',
  name: 'Laptop',
  pricePaise: R(60000),
  buyBy: '2027-03',
  categoryId: null,
  boughtAt: null,
  paidPaise: null,
  createdAt: new Date('2026-12-20T00:00:00Z'),
  ...over,
});
const tick = (month, rupees) => ({ month, amountPaise: R(rupees) });

describe('monthsLeft', () => {
  it('counts this month and the buy-by month', () => expect(monthsLeft('2027-01', '2027-03')).toBe(3));
  it('works across a year end', () => expect(monthsLeft('2026-11', '2027-02')).toBe(4));
  it('is at least 1 once the buy-by month has passed', () => expect(monthsLeft('2027-03', '2027-01')).toBe(1));
});

describe('planFor', () => {
  it('splits what is left evenly', () => expect(planFor({ pricePaise: R(60000), savedBeforePaise: 0, monthsLeft: 3 })).toBe(R(20000)));
  it('rounds up to the rupee', () => expect(planFor({ pricePaise: 1_000_001, savedBeforePaise: 0, monthsLeft: 3 })).toBe(333_400));
  it('is 0 once saved reaches the price', () => expect(planFor({ pricePaise: R(100), savedBeforePaise: R(150), monthsLeft: 2 })).toBe(0));
});

describe('statusFor', () => {
  it('bought wins', () => expect(statusFor({ item: item({ boughtAt: new Date() }), savedPaise: 0, thisMonth: '2027-05' })).toBe('bought'));
  it('ready when saved covers the price', () => expect(statusFor({ item: item(), savedPaise: R(60000), thisMonth: '2027-05' })).toBe('ready'));
  it('late after the buy-by month', () => expect(statusFor({ item: item(), savedPaise: 0, thisMonth: '2027-04' })).toBe('late'));
  it('saving otherwise', () => expect(statusFor({ item: item(), savedPaise: 0, thisMonth: '2027-03' })).toBe('saving'));
});

describe('present', () => {
  it('a skipped month makes the rest bigger', () => {
    const p = present(item(), [tick('2027-01', 20000)], '2027-03');
    expect(p.savedBeforePaise).toBe(R(20000));
    expect(p.plannedPaise).toBe(R(40000));
    expect(p.monthsLeft).toBe(1);
    expect(p.tickedPaise).toBeNull();
  });

  it('ticking this month leaves the plan as it was', () => {
    const before = present(item(), [tick('2027-01', 20000)], '2027-02');
    const after = present(item(), [tick('2027-01', 20000), tick('2027-02', 25000)], '2027-02');
    expect(after.plannedPaise).toBe(before.plannedPaise);
    expect(after.plannedPaise).toBe(R(20000));
    expect(after.tickedPaise).toBe(R(25000));
    expect(after.savedPaise).toBe(R(45000));
    expect(after.savedBeforePaise).toBe(R(20000));
  });

  it('a past buy-by month: late, 1 month left, the whole remainder now', () => {
    const p = present(item({ pricePaise: R(30000), buyBy: '2026-11' }), [tick('2026-10', 10000)], '2027-01');
    expect(p.status).toBe('late');
    expect(p.monthsLeft).toBe(1);
    expect(p.plannedPaise).toBe(R(20000));
  });
});

describe('totalsFor', () => {
  const laptop = () =>
    present(
      item({ boughtAt: new Date('2027-03-15T06:00:00Z'), paidPaise: R(60000) }),
      [tick('2027-01', 20000), tick('2027-02', 20000), tick('2027-03', 20000)],
      '2027-03',
    );

  it('bought this month: only earlier months come back off', () => {
    expect(totalsFor([laptop()], '2027-03')).toEqual({ setAsidePaise: 0, coveredPaise: R(40000) });
  });

  it('adds open items, ticked or planned', () => {
    const bike = present(item({ id: 'b', pricePaise: R(8000), buyBy: '2027-03' }), [], '2027-03');
    expect(totalsFor([laptop(), bike], '2027-03')).toEqual({ setAsidePaise: R(8000), coveredPaise: R(40000) });
  });

  it('covers no more than was paid', () => {
    const cheap = present(
      item({ boughtAt: new Date('2027-03-15T06:00:00Z'), paidPaise: R(30000) }),
      [tick('2027-01', 20000), tick('2027-02', 20000)],
      '2027-03',
    );
    expect(totalsFor([cheap], '2027-03').coveredPaise).toBe(R(30000));
  });

  it('ignores items bought in an earlier month', () => {
    const old = present(item({ boughtAt: new Date('2027-02-10T06:00:00Z'), paidPaise: R(60000) }), [tick('2027-01', 20000)], '2027-03');
    expect(totalsFor([old], '2027-03')).toEqual({ setAsidePaise: 0, coveredPaise: 0 });
  });
});
