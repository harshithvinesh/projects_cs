// The editable Overview board's layout rules (spec: docs/superpowers/specs/2026-12-04-editable-overview-design.md).
// Plain functions, no React, so they can be checked on their own. Every function returns new objects.
//
// A layout is { v: 7, desktop: [{ id, x, y, w, h }], phone: id[] | null }:
// `desktop` is the 12-column grid used from 1100 px up; `phone` is the stacked order used below that
// (null = follow the desktop reading order).

import { forClients } from '../../../lib/roles.js';

export const COLS = 12;
export const ROW_PX = 74;
export const GAP_PX = 12;
export const WIDE_MIN_PX = 1100;
export const TWO_COL_MIN_PX = 768;
const MAX_Y = 500;
const MAX_H = 12;

// Keep in sync with backend/src/modules/dashboard/dashboard.schema.js.
export const WIDGET_IDS = ['budget', 'earned', 'spent', 'saved', 'bars', 'heat', 'dues', 'todo', 'latest', 'recent', 'topcats', 'yoy', 'tds', 'target', 'saving', 'subs', 'loans', 'work'];

// Size a widget gets when added, and the smallest it can be resized to.
export const SIZES = {
  budget: { w: 12, h: 3, minW: 6, minH: 2 },
  target: { w: 12, h: 3, minW: 6, minH: 2 },
  saving: { w: 12, h: 3, minW: 6, minH: 2 },
  subs: { w: 12, h: 5, minW: 4, minH: 5 },
  loans: { w: 12, h: 5, minW: 4, minH: 5 },
  work: { w: 12, h: 5, minW: 4, minH: 5 },
  earned: { w: 4, h: 2, minW: 3, minH: 2 },
  spent: { w: 4, h: 2, minW: 3, minH: 2 },
  saved: { w: 4, h: 2, minW: 3, minH: 2 },
  bars: { w: 5, h: 4, minW: 4, minH: 3 },
  heat: { w: 4, h: 4, minW: 4, minH: 3 },
  dues: { w: 3, h: 5, minW: 3, minH: 3 },
  todo: { w: 4, h: 3, minW: 3, minH: 2 },
  latest: { w: 4, h: 3, minW: 3, minH: 3 },
  recent: { w: 8, h: 3, minW: 4, minH: 3 },
  topcats: { w: 4, h: 3, minW: 3, minH: 3 },
  yoy: { w: 4, h: 2, minW: 3, minH: 2 },
  tds: { w: 4, h: 3, minW: 3, minH: 3 },
};

const freeze = (layout) => Object.freeze({ ...layout, desktop: Object.freeze(layout.desktop.map((i) => Object.freeze(i))) });

// Today's Overview arrangement: the Budget card on top, then the board as it was in v1.
// "topcats" and "yoy" start in the widget library.
const V1_DEFAULT = [
  { id: 'earned', x: 0, y: 0, w: 4, h: 2 },
  { id: 'spent', x: 4, y: 0, w: 4, h: 2 },
  { id: 'saved', x: 8, y: 0, w: 4, h: 2 },
  { id: 'bars', x: 0, y: 2, w: 5, h: 4 },
  { id: 'heat', x: 5, y: 2, w: 4, h: 4 },
  { id: 'dues', x: 9, y: 2, w: 3, h: 7 },
  { id: 'todo', x: 0, y: 6, w: 5, h: 3 },
  { id: 'tds', x: 5, y: 6, w: 4, h: 3 },
  { id: 'latest', x: 0, y: 9, w: 4, h: 4 },
  { id: 'recent', x: 4, y: 9, w: 8, h: 4 },
];
const BUDGET_TOP = { id: 'budget', x: 0, y: 0, w: 12, h: 3 };
const withBudgetOnTop = (desktop) => [{ ...BUDGET_TOP }, ...desktop.map((i) => ({ ...i, y: i.y + BUDGET_TOP.h }))];

// A full-width card added in a later version goes right under the first of `anchors` that's on the
// board (or on top when none is), on desktop and in the phone order.
function insertUnder(card, anchors, desktop, phone) {
  const items = desktop.filter((i) => i && typeof i === 'object' && i.id !== card.id);
  const valid = (i) => Number.isFinite(i.y) && Number.isFinite(i.h);
  const anchor = anchors.map((id) => items.find((i) => i.id === id && valid(i))).find(Boolean);
  const top = anchor ? anchor.y + anchor.h : 0;
  const shifted = items.map((i) => (i !== anchor && Number.isFinite(i.y) && i.y >= top ? { ...i, y: i.y + card.h } : i));
  let order = phone;
  if (Array.isArray(phone)) {
    const rest = phone.filter((id) => id !== card.id);
    const after = anchors.map((id) => rest.indexOf(id)).find((at) => at >= 0) ?? -1;
    order = [...rest.slice(0, after + 1), card.id, ...rest.slice(after + 1)];
  }
  return { desktop: [...shifted, { ...card, y: top }], phone: order };
}

// The Target card (v3) goes under the Budget card; Saving for (v4) under Target, else Budget;
// Subscriptions (v5) under Saving for, else the same; Loans (v6) under Subscriptions, else the same; Work (v7) under Target, else Budget.
const withTarget = (desktop, phone) => insertUnder({ id: 'target', x: 0, w: 12, h: 3 }, ['budget'], desktop, phone);
const withSaving = (desktop, phone) => insertUnder({ id: 'saving', x: 0, w: 12, h: 3 }, ['target', 'budget'], desktop, phone);
const withSubs = (desktop, phone) => insertUnder({ id: 'subs', x: 0, w: 12, h: 5 }, ['saving', 'target', 'budget'], desktop, phone);
const withLoans = (desktop, phone) => insertUnder({ id: 'loans', x: 0, w: 12, h: 5 }, ['subs', 'saving', 'target', 'budget'], desktop, phone);
const withWork = (desktop, phone) => insertUnder({ id: 'work', x: 0, w: 12, h: 5 }, ['target', 'budget'], desktop, phone);

export const DEFAULT_LAYOUT = freeze({
  v: 7,
  phone: null,
  desktop: [withTarget, withSaving, withSubs, withLoans, withWork].reduce((desktop, add) => add(desktop, null).desktop, withBudgetOnTop(V1_DEFAULT)),
});

const copy = (layout) => ({ v: 7, phone: layout.phone ? [...layout.phone] : null, desktop: layout.desktop.map((i) => ({ ...i })) });
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const readingOrder = (a, b) => a.y - b.y || a.x - b.x;

// Fit one item to the grid and to its widget's minimum size.
function fit(item) {
  const size = SIZES[item.id];
  const num = (v, fallback) => (Number.isFinite(v) ? Math.round(v) : fallback);
  const w = clamp(num(item.w, size.w), size.minW, COLS);
  const h = clamp(num(item.h, size.h), size.minH, MAX_H);
  return { id: item.id, x: clamp(num(item.x, 0), 0, COLS - w), y: clamp(num(item.y, 0), 0, MAX_Y), w, h };
}

// Resolve overlaps: the moving card keeps its spot; every other card floats up as far as it can,
// then is pushed down until it overlaps nothing.
export function settle(desktop, movingId) {
  const items = desktop.map((i) => ({ ...i }));
  const moving = items.find((i) => i.id === movingId);
  const order = [...(moving ? [moving] : []), ...items.filter((i) => i !== moving).sort(readingOrder)];
  const placed = [];
  for (const item of order) {
    if (item !== moving) {
      while (item.y > 0 && !placed.some((p) => overlap({ ...item, y: item.y - 1 }, p))) item.y -= 1;
    }
    while (placed.some((p) => overlap(item, p))) item.y += 1;
    placed.push(item);
  }
  return items;
}

// Order used below 1100 px: the saved phone order, or the desktop reading order.
export function stackedOrder(layout) {
  return layout.phone ? [...layout.phone] : [...layout.desktop].sort(readingOrder).map((i) => i.id);
}

// Make any stored value safe to show. Never throws; anything unusable becomes the default layout.
// A v1 layout (from before the Budget card) gets the card on top once, and a v1 or v2 one (from before
// the Target card) gets that card under the budget once, and a v1–v3 one gets Saving for under Target
// once, a v1–v4 one gets Subscriptions under that once, and a v1–v5 one gets Loans under that once,
// and a v1–v6 one gets Work under Target once; after that it's the owner's.
export function repair(raw) {
  if (!raw || typeof raw !== 'object' || ![1, 2, 3, 4, 5, 6, 7].includes(raw.v) || !Array.isArray(raw.desktop)) return copy(DEFAULT_LAYOUT);
  let items = raw.desktop;
  let rawPhone = raw.phone;
  if (raw.v === 1) {
    items = withBudgetOnTop(items.filter((i) => i && i.id !== 'budget'));
    rawPhone = Array.isArray(rawPhone) ? ['budget', ...rawPhone] : rawPhone;
  }
  if (raw.v < 3) ({ desktop: items, phone: rawPhone } = withTarget(items, rawPhone));
  if (raw.v < 4) ({ desktop: items, phone: rawPhone } = withSaving(items, rawPhone));
  if (raw.v < 5) ({ desktop: items, phone: rawPhone } = withSubs(items, rawPhone));
  if (raw.v < 6) ({ desktop: items, phone: rawPhone } = withLoans(items, rawPhone));
  if (raw.v < 7) ({ desktop: items, phone: rawPhone } = withWork(items, rawPhone));
  const seen = new Set();
  const desktop = [];
  for (const item of items) {
    if (!item || !WIDGET_IDS.includes(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    desktop.push(fit(item));
  }
  const settled = settle(desktop);
  let phone = null;
  if (Array.isArray(rawPhone)) {
    phone = [...new Set(rawPhone.filter((id) => seen.has(id)))];
    for (const id of stackedOrder({ desktop: settled, phone: null })) if (!phone.includes(id)) phone.push(id);
  }
  return { v: 7, desktop: settled, phone };
}

// The Overview an account starts with (F31): without the freelancer cards for students and salaried people.
const PLAIN_LAYOUT = (() => {
  const plain = ['target', 'tds', 'work'].reduce(removeWidget, DEFAULT_LAYOUT);
  return freeze({ ...plain, desktop: plain.desktop.map((i) => (i.id === 'todo' ? { ...i, w: 9 } : i)) });
})();
export const defaultLayout = (roles) => (forClients(roles) ? DEFAULT_LAYOUT : PLAIN_LAYOUT);

export function missingWidgets(layout) {
  return WIDGET_IDS.filter((id) => !layout.desktop.some((i) => i.id === id));
}

// Add at the top-left (pushing the rest down) and first in a custom phone order.
export function addWidget(layout, id) {
  if (!WIDGET_IDS.includes(id) || layout.desktop.some((i) => i.id === id)) return copy(layout);
  const { w, h } = SIZES[id];
  return {
    v: 7,
    desktop: settle([{ id, x: 0, y: 0, w, h }, ...layout.desktop], id),
    phone: layout.phone ? [id, ...layout.phone] : null,
  };
}

// Put a card from the default layout back in its usual place (last in a custom phone order).
export function restoreWidget(layout, id) {
  if (layout.desktop.some((i) => i.id === id)) return copy(layout);
  const home = DEFAULT_LAYOUT.desktop.find((i) => i.id === id);
  return { v: 7, desktop: settle([{ ...home }, ...layout.desktop], id), phone: layout.phone ? [...layout.phone, id] : null };
}

export function removeWidget(layout, id) {
  return {
    v: 7,
    desktop: settle(layout.desktop.filter((i) => i.id !== id)),
    phone: layout.phone ? layout.phone.filter((p) => p !== id) : null,
  };
}

// Move or resize one card to { x, y, w, h } (snapped and clamped), pushing others aside.
export function placeWidget(layout, id, rect) {
  const desktop = layout.desktop.map((i) => (i.id === id ? fit({ id, ...rect }) : { ...i }));
  return { v: 7, desktop: settle(desktop, id), phone: layout.phone ? [...layout.phone] : null };
}

// Float every card up as far as it goes. Used when a drag or keyboard move ends, so what is saved
// is exactly what repair() will show after a reload.
export function compact(layout) {
  return { v: 7, desktop: settle(layout.desktop), phone: layout.phone ? [...layout.phone] : null };
}

// Swap a card with its neighbour in the stacked order (delta -1 = up, +1 = down).
export function moveInStack(layout, id, delta) {
  const order = stackedOrder(layout);
  const from = order.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= order.length) return layout;
  [order[from], order[to]] = [order[to], order[from]];
  return { v: 7, desktop: layout.desktop.map((i) => ({ ...i })), phone: order };
}
