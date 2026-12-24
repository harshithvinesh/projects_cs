const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned } = require('../../lib/common');
const { currentFyStart, yearRange } = require('../../lib/dates');
const { amountOf, inOrder, position } = require('../../lib/trades');

// F10 trades, typed by hand. They never create transactions, so nothing counts as earned or spent twice.
// Holdings and profit are worked out from the trades on every read. See docs/DATABASE.md (Holding, Trade).

const wrong = (field, message) => new AppError('VALIDATION_ERROR', 400, message, [{ field, message }]);

// One write at a time per account, so two sales can't both take the last units.
const lock = (tx, userId) => tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

const sum = (rows, field) => rows.reduce((n, r) => n + r[field], 0);

function present({ trades, ...holding }) {
  const { heldMilli, investedPaise, booked } = position(trades);
  const last = inOrder(trades).at(-1);
  const typed = holding.pricedAt && holding.pricedAt >= last.date; // a later trade knows the price better
  const pricePaise = typed ? holding.pricePaise : last.pricePaise;
  return {
    holding: {
      id: holding.id,
      name: holding.name,
      kind: holding.kind,
      heldMilli,
      investedPaise,
      pricePaise,
      pricedAt: typed ? holding.pricedAt : last.date,
      valuePaise: amountOf(heldMilli, pricePaise),
      bookedPaise: Object.values(booked).reduce((a, b) => a + b, 0),
    },
    trades: trades.map((t) => ({
      id: t.id,
      holdingId: t.holdingId,
      name: holding.name,
      kind: holding.kind,
      side: t.side,
      quantityMilli: t.quantityMilli,
      pricePaise: t.pricePaise,
      chargesPaise: t.chargesPaise,
      amountPaise: amountOf(t.quantityMilli, t.pricePaise),
      bookedPaise: booked[t.id] ?? null,
      date: t.date,
      createdAt: t.createdAt,
    })),
  };
}

// shortcut: every trade in one response, since first in first out needs them all; page the history past a few thousand.
async function getBook(userId, now = new Date()) {
  const rows = (await prisma.holding.findMany({ where: { userId }, include: { trades: true } })).map(present);
  const holdings = rows.map((r) => r.holding).sort((a, b) => b.valuePaise - a.valuePaise || a.name.localeCompare(b.name));
  const trades = inOrder(rows.flatMap((r) => r.trades)).reverse();
  const fy = currentFyStart(now);
  const { from } = yearRange(fy, now);
  return {
    holdings,
    trades,
    totals: {
      valuePaise: sum(holdings, 'valuePaise'),
      investedPaise: sum(holdings, 'investedPaise'),
      bookedPaise: sum(holdings, 'bookedPaise'),
      bookedFyPaise: sum(trades.filter((t) => t.date >= from), 'bookedPaise'),
      fy,
    },
  };
}

function createTrade(userId, { holdingId, name, kind, ...data }) {
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    let holding;
    if (holdingId) holding = await findOwned(tx.holding, userId, holdingId);
    else {
      const mine = await tx.holding.findMany({ where: { userId } });
      holding = mine.find((h) => h.name.toLowerCase() === name.toLowerCase());
      if (!holding && data.side === 'SELL') throw wrong('name', "You don't hold this. Add the buy first.");
      holding ??= await tx.holding.create({ data: { userId, name, kind } });
    }
    const trade = await tx.trade.create({ data: { ...data, userId, holdingId: holding.id } });
    const trades = await tx.trade.findMany({ where: { userId, holdingId: holding.id } });
    if (!position(trades)) throw wrong('quantityMilli', "That's more than you held on that day");
    return trade;
  });
}

async function setPrice(userId, holdingId, pricePaise) {
  await findOwned(prisma.holding, userId, holdingId);
  const holding = await prisma.holding.update({
    where: { id: holdingId, userId },
    data: { pricePaise, pricedAt: new Date() },
    include: { trades: true },
  });
  return present(holding).holding;
}

function removeTrade(userId, tradeId) {
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const { holdingId } = await findOwned(tx.trade, userId, tradeId);
    const rest = await tx.trade.findMany({ where: { userId, holdingId, id: { not: tradeId } } });
    if (!position(rest)) throw new AppError('TRADE_IN_USE', 409, 'You sold some of these later. Delete that sale first.');
    if (rest.length) await tx.trade.delete({ where: { id: tradeId, userId } });
    else await tx.holding.delete({ where: { id: holdingId, userId } }); // its trades go with it (cascade)
  });
}

module.exports = { getBook, createTrade, setPrice, removeTrade };
