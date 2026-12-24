const { istDayKey } = require('./dates');

// F10 trade maths. Quantities are thousandths of a unit (funds sell fractions), money is paise.

const amountOf = (quantityMilli, pricePaise) => Math.round((quantityMilli * pricePaise) / 1000);

// Oldest first by IST day; on one day buys come before sales, since only the day is known.
const inOrder = (trades) =>
  trades
    .map((t) => ({ t, day: istDayKey(t.date) }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.t.side.localeCompare(b.t.side) || a.t.createdAt - b.t.createdAt)
    .map(({ t }) => t);

/**
 * One holding's trades, first in first out: what is still held, what it cost (buying charges included), and
 * the profit each sale booked by trade id. null when a sale takes more than was held on its day.
 */
function position(trades) {
  const lots = [];
  const booked = {};
  for (const t of inOrder(trades)) {
    const amount = amountOf(t.quantityMilli, t.pricePaise);
    if (t.side === 'BUY') {
      lots.push({ milli: t.quantityMilli, cost: amount + t.chargesPaise });
      continue;
    }
    let left = t.quantityMilli;
    let cost = 0;
    while (left > 0) {
      const lot = lots[0];
      if (!lot) return null;
      const milli = Math.min(left, lot.milli);
      const part = milli === lot.milli ? lot.cost : Math.round((lot.cost * milli) / lot.milli);
      lot.milli -= milli;
      lot.cost -= part;
      left -= milli;
      cost += part;
      if (!lot.milli) lots.shift();
    }
    booked[t.id] = amount - t.chargesPaise - cost;
  }
  return {
    heldMilli: lots.reduce((n, l) => n + l.milli, 0),
    investedPaise: lots.reduce((n, l) => n + l.cost, 0),
    booked,
  };
}

module.exports = { amountOf, inOrder, position };
