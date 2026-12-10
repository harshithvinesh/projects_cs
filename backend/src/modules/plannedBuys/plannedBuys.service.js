const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned } = require('../../lib/common');
const { istMonthKey, currentIstMonth } = require('../../lib/dates');
const { isDemoEmail } = require('../../lib/demo');
const { present, totalsFor } = require('../../lib/plannedBuys');

// Planned buys (spec: docs/superpowers/specs/2026-12-10-planned-buys-design.md). Set-asides are never
// transactions; only "bought" records one EXPENSE, and undoing it removes that expense again.

const MAX_OPEN = 20;
const MAX_AHEAD = 60; // months after this one a buy-by month may be

const withSetAsides = { setAsides: { select: { month: true, amountPaise: true } } };

const toIndex = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};
const toKey = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;

function assertNotDemo(user) {
  if (isDemoEmail(user.email)) throw new AppError('DEMO_READ_ONLY', 403, "The demo account's planned buys can't be changed.");
}

function checkBuyBy(buyBy, now) {
  const cur = toIndex(istMonthKey(now));
  const i = toIndex(buyBy);
  if (i < cur || i > cur + MAX_AHEAD) {
    throw new AppError('VALIDATION_ERROR', 400, `Pick a buy-by month from ${toKey(cur)} to ${toKey(cur + MAX_AHEAD)}.`);
  }
}

async function ownedCategoryId(userId, categoryId) {
  if (categoryId) return (await findOwned(prisma.category, userId, categoryId)).id;
  return null;
}

const show = (row, now = new Date()) => present(row, row.setAsides, istMonthKey(now));

async function findItem(userId, id) {
  return findOwned(prisma.plannedBuy, userId, id, { include: withSetAsides });
}

function assertOpen(row) {
  if (row.boughtAt) throw new AppError('ALREADY_BOUGHT', 409, 'This is already bought. Undo that first.');
}

/** Open items and anything bought this month, soonest buy-by first, plus the Budget card's totals. */
async function listPlannedBuys(userId, now = new Date()) {
  const { from } = currentIstMonth(now);
  const rows = await prisma.plannedBuy.findMany({
    where: { userId, OR: [{ boughtAt: null }, { boughtAt: { gte: from } }] },
    include: withSetAsides,
    orderBy: [{ buyBy: 'asc' }, { createdAt: 'asc' }],
  });
  const items = rows.map((r) => show(r, now));
  return { items, totals: totalsFor(items, istMonthKey(now)) };
}

async function createPlannedBuy(user, data, now = new Date()) {
  assertNotDemo(user);
  checkBuyBy(data.buyBy, now);
  const open = await prisma.plannedBuy.count({ where: { userId: user.id, boughtAt: null } });
  if (open >= MAX_OPEN) throw new AppError('TOO_MANY', 409, `You can plan up to ${MAX_OPEN} buys at a time.`);
  const categoryId = await ownedCategoryId(user.id, data.categoryId);
  const row = await prisma.plannedBuy.create({ data: { ...data, categoryId, userId: user.id }, include: withSetAsides });
  return show(row, now);
}

async function updatePlannedBuy(user, id, data, now = new Date()) {
  assertNotDemo(user);
  assertOpen(await findItem(user.id, id));
  if (data.buyBy) checkBuyBy(data.buyBy, now);
  if (data.categoryId) await ownedCategoryId(user.id, data.categoryId);
  return show(await prisma.plannedBuy.update({ where: { id }, data, include: withSetAsides }), now);
}

async function removePlannedBuy(user, id) {
  assertNotDemo(user);
  await findItem(user.id, id);
  // Its set-asides go with it (cascade); an expense from buying it stays recorded.
  await prisma.plannedBuy.delete({ where: { id } });
}

async function setAside(user, id, { amountPaise }, now = new Date()) {
  assertNotDemo(user);
  const row = await findItem(user.id, id);
  assertOpen(row);
  const month = istMonthKey(now);
  const { savedBeforePaise } = show(row, now);
  const left = row.pricePaise - savedBeforePaise;
  if (amountPaise > left) throw new AppError('VALIDATION_ERROR', 400, 'That is more than is left to save for it.');
  await prisma.setAside.upsert({
    where: { plannedBuyId_month: { plannedBuyId: id, month } },
    create: { userId: user.id, plannedBuyId: id, month, amountPaise },
    update: { amountPaise },
  });
  return show(await findItem(user.id, id), now);
}

async function undoSetAside(user, id, now = new Date()) {
  assertNotDemo(user);
  const row = await findItem(user.id, id);
  assertOpen(row);
  const { count } = await prisma.setAside.deleteMany({ where: { userId: user.id, plannedBuyId: id, month: istMonthKey(now) } });
  if (!count) throw new AppError('NOT_SET_ASIDE', 404, 'Nothing set aside this month');
  return show(await findItem(user.id, id), now);
}

async function markBought(user, id, { paidPaise }, now = new Date()) {
  assertNotDemo(user);
  const row = await findItem(user.id, id);
  assertOpen(row);
  return prisma.$transaction(async (tx) => {
    const expense = await tx.transaction.create({
      data: {
        userId: user.id,
        type: 'EXPENSE',
        amountPaise: paidPaise,
        date: now,
        title: row.name,
        categoryId: row.categoryId,
        source: 'MANUAL',
        fingerprint: `buy:${row.id}`,
      },
    });
    const updated = await tx.plannedBuy.update({
      where: { id },
      data: { boughtAt: now, paidPaise, transactionId: expense.id },
      include: withSetAsides,
    });
    return show(updated, now);
  });
}

async function undoBought(user, id, now = new Date()) {
  assertNotDemo(user);
  const row = await findItem(user.id, id);
  if (!row.boughtAt) throw new AppError('NOT_BOUGHT', 409, 'This has not been bought');
  return prisma.$transaction(async (tx) => {
    if (row.transactionId) await tx.transaction.deleteMany({ where: { id: row.transactionId, userId: user.id } });
    const updated = await tx.plannedBuy.update({
      where: { id },
      data: { boughtAt: null, paidPaise: null, transactionId: null },
      include: withSetAsides,
    });
    return show(updated, now);
  });
}

module.exports = {
  listPlannedBuys,
  createPlannedBuy,
  updatePlannedBuy,
  removePlannedBuy,
  setAside,
  undoSetAside,
  markBought,
  undoBought,
};
