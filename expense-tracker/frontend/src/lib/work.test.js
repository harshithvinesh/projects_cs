import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWork, namesOf, pack } from './work.js';

test('a transaction follows its category unless it has its own side', () => {
  assert.equal(isWork({ type: 'EXPENSE', business: null, category: { business: true } }), true);
  assert.equal(isWork({ type: 'EXPENSE', business: false, category: { business: true } }), false);
  assert.equal(isWork({ type: 'EXPENSE', business: null, category: null }), false);
  assert.equal(isWork({ type: 'INCOME', business: null, category: null }), true);
  assert.equal(isWork({ type: 'INCOME', business: null, category: { business: false } }), false);
});

test('packs the biggest things, each inside its own bag', () => {
  const items = Array.from({ length: 9 }, (_, n) => ({ categoryId: `c${n}`, name: `C${n}`, business: false, spentPaise: 900 - n * 100 }));
  const packed = pack([...items, { categoryId: 'c0', name: 'C0', business: true, spentPaise: 50 }]);
  assert.equal(packed.length, 7);
  assert.ok(packed.filter((p) => !p.business).every((p) => p.x >= 368 && p.x <= 520 && p.key !== 'c8:false'));
  assert.equal(packed.find((p) => p.business).from, 'c0:false');
  assert.ok(packed.every((p) => p.scale >= 0.8 && p.scale <= 1.25));
  assert.deepEqual(pack([]), []);
});

test('names a few things and counts the rest', () => {
  const of = (...names) => namesOf(names.map((name) => ({ name })));
  assert.equal(of(), '');
  assert.equal(of('Rent'), 'Rent');
  assert.equal(of('Rent', 'Food', 'Bills'), 'Rent, Food and Bills');
  assert.equal(of('Rent', 'Food', 'Bills', 'Health'), 'Rent, Food and 2 more');
});
