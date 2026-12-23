import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_LAYOUT, defaultLayout, missingWidgets, repair, removeWidget, restoreWidget, settle } from '../features/dashboard/board/layout.js';
import { clientsVisible, demoClientsOn } from './roles.js';

const ids = (layout) => layout.desktop.map((i) => i.id);
const rects = (layout) => Object.fromEntries(layout.desktop.map((i) => [i.id, [i.x, i.y, i.w, i.h]]));

test('Clients shows for freelancers and for nobody-in-particular, unless switched', () => {
  assert.equal(clientsVisible([], null), true);
  assert.equal(clientsVisible(['STUDENT', 'FREELANCER'], null), true);
  assert.equal(clientsVisible(['STUDENT', 'SALARIED'], null), false);
  assert.equal(clientsVisible(['STUDENT'], true), true);
  assert.equal(clientsVisible(['FREELANCER'], false), false);
});

test('in the demo tab, becoming a freelancer clears the Clients switch', () => {
  assert.equal(demoClientsOn(['STUDENT'], ['STUDENT', 'FREELANCER'], false), null);
  assert.equal(demoClientsOn(['STUDENT'], ['SALARIED'], true), true);
  assert.equal(demoClientsOn(['FREELANCER'], ['FREELANCER', 'STUDENT'], false), false);
});

test('students and salaried people start without the income target and TDS cards', () => {
  for (const roles of [['STUDENT'], ['SALARIED'], ['STUDENT', 'SALARIED']]) {
    const layout = defaultLayout(roles);
    assert.ok(!ids(layout).includes('target') && !ids(layout).includes('tds'));
    assert.ok(ids(layout).includes('budget') && ids(layout).includes('dues'));
  }
  assert.deepEqual(defaultLayout(['FREELANCER', 'STUDENT']), DEFAULT_LAYOUT);
  assert.deepEqual(defaultLayout([]), DEFAULT_LAYOUT);
});

test('default layouts have no overlaps or gaps to close', () => {
  for (const roles of [[], ['STUDENT']]) {
    const layout = defaultLayout(roles);
    assert.deepEqual(rects({ desktop: settle(layout.desktop) }), rects(layout));
    assert.deepEqual(rects(repair(layout)), rects(layout));
  }
});

test('switching a card off and on puts it back where it was', () => {
  for (const id of ['target', 'tds']) {
    const off = removeWidget(repair(DEFAULT_LAYOUT), id);
    assert.ok(missingWidgets(off).includes(id));
    assert.deepEqual(rects(restoreWidget(off, id)), rects(DEFAULT_LAYOUT));
  }
  const phone = { ...removeWidget(repair(DEFAULT_LAYOUT), 'tds'), phone: ['todo', 'budget'] };
  assert.equal(restoreWidget(phone, 'tds').phone.at(-1), 'tds');
});

test('older layouts get the Loans card once, right under Subscriptions', () => {
  const v5 = { v: 5, phone: ['subs', 'todo'], desktop: [{ id: 'subs', x: 0, y: 0, w: 12, h: 5 }, { id: 'todo', x: 0, y: 5, w: 4, h: 3 }] };
  const now = repair(v5);
  assert.deepEqual(rects(now).loans, [0, 5, 12, 5]);
  assert.deepEqual(now.phone, ['subs', 'loans', 'todo']);
  assert.ok(!ids(repair(removeWidget(now, 'loans'))).includes('loans')); // removed stays removed
});
