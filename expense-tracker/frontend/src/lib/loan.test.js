import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emiFor, interestOf, monthsFrom, schedule } from './loan.js';

const LAPTOP = { amountPaise: 6000000, rateBp: 1400, months: 12, emiPaise: 538700 };

// The same numbers are checked in backend/src/lib/loan.test.js, so the two copies can't drift apart.
test('EMI to the rupee, the rest settled in the last one', () => {
  assert.equal(emiFor(6000000, 1400, 12), 538700);
  assert.equal(emiFor(3000000, 0, 6), 500000);
  const rows = schedule(LAPTOP);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0], { pay: 538700, interest: 70000, left: 5531300 });
  assert.equal(rows[11].pay, 538991);
  assert.equal(rows[11].left, 0);
  assert.equal(interestOf(rows), 464691);
});

test('paying extra never costs more, and always pays back exactly the loan', () => {
  const plain = schedule(LAPTOP);
  for (const extra of [{ from: 4, once: 1000000 }, { from: 4, monthly: 200000 }, { from: 0, once: 6000000 }, { from: 11, monthly: 1 }]) {
    const rows = schedule(LAPTOP, extra);
    assert.ok(rows.length <= plain.length);
    assert.ok(interestOf(rows) <= interestOf(plain));
    assert.equal(rows.reduce((s, r) => s + r.pay - r.interest, 0) + (extra.once ?? 0), LAPTOP.amountPaise);
  }
  assert.equal(schedule(LAPTOP, { from: 4, once: 9000000 }).length, 4); // clears it today
});

test('months count from the due date in India', () => {
  assert.equal(monthsFrom('2026-12-31T20:00:00Z', 0), 'Jan 2027'); // already 1 January there
  assert.equal(monthsFrom('2027-01-31T06:30:00Z', 1), 'Feb 2027');
  assert.equal(monthsFrom('2027-01-05T06:30:00Z', -4), 'Sept 2026');
});
