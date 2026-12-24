import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatUnits, mixOf, percentOf, signedINR, unitsToMilli } from './trades.js';

test('units are typed with up to three decimals', () => {
  assert.equal(unitsToMilli('10'), 10000);
  assert.equal(unitsToMilli('1,250.5'), 1250500);
  assert.equal(unitsToMilli('0.001'), 1);
  for (const bad of ['', '0', '-1', '1.2345', 'ten', '1e3']) assert.equal(unitsToMilli(bad), null);
});

test('units read back without extra zeros', () => {
  assert.equal(formatUnits(10000), '10');
  assert.equal(formatUnits(1250500), '1,250.5');
  assert.equal(formatUnits(12345), '12.345');
});

test('gains and losses carry their sign', () => {
  assert.equal(signedINR(150049), '+₹1,500');
  assert.equal(signedINR(-150000), '−₹1,500');
  assert.equal(signedINR(0), '₹0');
  assert.equal(percentOf(500, 10000), '+5%');
  assert.equal(percentOf(-1234, 10000), '−12.3%');
  assert.equal(percentOf(100, 0), null);
});

test('the mix adds up holdings of one kind, biggest first', () => {
  const mix = mixOf([
    { kind: 'STOCK', valuePaise: 3000 },
    { kind: 'GOLD', valuePaise: 1000 },
    { kind: 'STOCK', valuePaise: 1000 },
    { kind: 'FUND', valuePaise: 5000 },
    { kind: 'ETF', valuePaise: 0 },
  ]);
  assert.deepEqual(mix.map((m) => [m.kind, m.share]), [['FUND', 50], ['STOCK', 40], ['GOLD', 10]]);
  assert.deepEqual(mixOf([]), []);
});
