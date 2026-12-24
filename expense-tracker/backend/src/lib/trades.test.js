import { describe, it, expect } from 'vitest';
import { amountOf, position } from './trades.js';

let n = 0;
const t = (side, day, qty, rupees, chargesPaise = 0) => ({
  id: `t${(n += 1)}`, side, date: new Date(`2026-${day}T06:30:00Z`), createdAt: new Date(2026, 0, 1, 0, 0, n), quantityMilli: qty * 1000, pricePaise: rupees * 100, chargesPaise,
});

describe('trade maths (F10)', () => {
  it('sells the oldest units first', () => {
    const sell = t('SELL', '06-01', 15, 130);
    const p = position([t('BUY', '04-01', 10, 100), t('BUY', '05-01', 10, 120), sell]);
    expect(p).toMatchObject({ heldMilli: 5000, investedPaise: 60000 }); // 5 left from the ₹120 lot
    expect(p.booked).toEqual({ [sell.id]: 35000 }); // 15 × 130 − (10 × 100 + 5 × 120)
  });

  it('counts charges on both sides', () => {
    const sell = t('SELL', '06-01', 10, 110, 1500);
    expect(position([t('BUY', '04-01', 10, 100, 2000), sell]).booked[sell.id]).toBe(6500);
  });

  it('loses no paisa when a lot is sold in parts', () => {
    const sells = [t('SELL', '05-01', 1, 34), t('SELL', '05-02', 1, 34), t('SELL', '05-03', 1, 34)];
    const p = position([t('BUY', '04-01', 3, 33, 100), ...sells]); // cost 10000, not divisible by 3
    expect(p).toMatchObject({ heldMilli: 0, investedPaise: 0 });
    expect(Object.values(p.booked).reduce((a, b) => a + b, 0)).toBe(3 * 3400 - 10000);
  });

  it('puts the buy first when both happened on one day', () => {
    const sell = t('SELL', '04-01', 5, 110);
    expect(position([sell, t('BUY', '04-01', 5, 100)]).booked[sell.id]).toBe(5000);
  });

  it('is null when more was sold than held on that day', () => {
    expect(position([t('BUY', '04-01', 5, 100), t('SELL', '04-02', 6, 100)])).toBeNull();
    expect(position([t('SELL', '04-01', 5, 100), t('BUY', '04-02', 5, 100)])).toBeNull();
  });

  it('works out fund units to three decimals', () => {
    expect(amountOf(12345, 8412)).toBe(103846); // 12.345 × ₹84.12
  });
});
