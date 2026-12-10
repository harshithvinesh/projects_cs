// Planned buys month maths (spec: docs/superpowers/specs/2026-12-10-planned-buys-design.md).
// Pure, so the rules that keep the Budget card honest are unit-tested on their own.
const { istMonthKey } = require('./dates');

const index = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};

/** Months from `thisMonth` to `buyBy`, both counted; at least 1 (a past buy-by means "now"). */
function monthsLeft(thisMonth, buyBy) {
  return Math.max(1, index(buyBy) - index(thisMonth) + 1);
}

/** This month's set-aside: what's left before this month, split over the months left, up to the rupee. */
function planFor({ pricePaise, savedBeforePaise, monthsLeft: n }) {
  const left = pricePaise - savedBeforePaise;
  if (left <= 0) return 0;
  return Math.ceil(left / n / 100) * 100;
}

function statusFor({ item, savedPaise, thisMonth }) {
  if (item.boughtAt) return 'bought';
  if (savedPaise >= item.pricePaise) return 'ready';
  if (item.buyBy < thisMonth) return 'late';
  return 'saving';
}

/** One PlannedBuy row and its SetAside rows, as the API returns it. */
function present(item, setAsides, thisMonth) {
  let savedBeforePaise = 0;
  let tickedPaise = null;
  for (const s of setAsides) {
    if (s.month === thisMonth) tickedPaise = s.amountPaise;
    else if (s.month < thisMonth) savedBeforePaise += s.amountPaise;
  }
  const savedPaise = savedBeforePaise + (tickedPaise ?? 0);
  const left = monthsLeft(thisMonth, item.buyBy);
  return {
    id: item.id,
    name: item.name,
    pricePaise: item.pricePaise,
    buyBy: item.buyBy,
    categoryId: item.categoryId ?? null,
    boughtAt: item.boughtAt ?? null,
    paidPaise: item.paidPaise ?? null,
    savedPaise,
    savedBeforePaise,
    tickedPaise,
    plannedPaise: item.boughtAt ? 0 : planFor({ pricePaise: item.pricePaise, savedBeforePaise, monthsLeft: left }),
    monthsLeft: left,
    status: statusFor({ item, savedPaise, thisMonth }),
  };
}

/**
 * What the Budget card adds to this month's committed: open items' set-asides (ticked, else planned),
 * minus what earlier months already set aside for anything bought this month (so it isn't counted twice).
 */
function totalsFor(items, thisMonth) {
  let setAsidePaise = 0;
  let coveredPaise = 0;
  for (const i of items) {
    if (!i.boughtAt) setAsidePaise += i.tickedPaise ?? i.plannedPaise;
    else if (istMonthKey(new Date(i.boughtAt)) === thisMonth) coveredPaise += Math.min(i.savedBeforePaise, i.paidPaise ?? 0);
  }
  return { setAsidePaise, coveredPaise };
}

module.exports = { monthsLeft, planFor, statusFor, present, totalsFor };
