const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned } = require('../../lib/common');
const { addIstMonth, istDayKey } = require('../../lib/dates');

// F18 "You pay". Paying a bill creates a real EXPENSE transaction, so the dashboard's
// "Spent" includes it; undo removes that expense again. See docs/DATABASE.md (Bill).

const withCategory = { category: { select: { id: true, name: true } } };
const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

const REPEAT_MONTHS = { MONTHLY: 1, YEARLY: 12 };

// A one-off bill is settled once paid; a repeating one is never "done", it just moves on.
const isSettled = (bill) => bill.repeat === 'NONE' && Boolean(bill.lastTransactionId);

function present(bill, now = new Date()) {
  return {
    ...bill,
    settled: isSettled(bill),
    paidRecently: Boolean(bill.lastTransactionId && bill.lastPaidAt && now - bill.lastPaidAt < RECENT_MS),
  };
}

async function ownedCategoryId(userId, categoryId) {
  if (categoryId) return (await findOwned(prisma.category, userId, categoryId)).id;
  return null;
}

async function listBills(userId) {
  const rows = await prisma.bill.findMany({ where: { userId }, include: withCategory, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }] });
  const now = new Date();
  // Still to pay first (soonest due on top), then settled one-off bills.
  return rows.map((b) => present(b, now)).sort((a, b) => Number(a.settled) - Number(b.settled));
}

// F33: a subscription repeats, and only a subscription can be stopped.
function checkSubscription({ subscription, repeat, stoppedAt }) {
  if (subscription && repeat === 'NONE') throw new AppError('VALIDATION_ERROR', 400, 'A subscription renews every month or every year');
  if (stoppedAt && !subscription) throw new AppError('VALIDATION_ERROR', 400, 'Only a subscription can be turned off');
}

// The first renewal from today on, counted from the original date so 31 Jan doesn't drift to the 28th.
function nextRenewal(dueDate, repeat, now) {
  let next = dueDate;
  for (let n = 1; istDayKey(next) < istDayKey(now); n += 1) next = addIstMonth(dueDate, n * REPEAT_MONTHS[repeat]);
  return next;
}

async function createBill(userId, data) {
  checkSubscription(data);
  let categoryId = await ownedCategoryId(userId, data.categoryId);
  if (!categoryId && data.categoryId === undefined) {
    const bills = await prisma.category.findFirst({ where: { userId, name: 'Bills' } });
    categoryId = bills?.id ?? null;
  }
  const bill = await prisma.bill.create({ data: { ...data, categoryId, userId }, include: withCategory });
  return present(bill);
}

async function updateBill(userId, billId, { stopped, ...data }, now = new Date()) {
  const bill = await findOwned(prisma.bill, userId, billId);
  if (stopped !== undefined) data.stoppedAt = stopped ? (bill.stoppedAt ?? now) : null;
  const next = { ...bill, ...data };
  checkSubscription(next);
  // Started again: renewals missed while it was off were never owed.
  if (bill.stoppedAt && !next.stoppedAt) data.dueDate = nextRenewal(next.dueDate, next.repeat, now);
  if (data.categoryId) await ownedCategoryId(userId, data.categoryId);
  return present(await prisma.bill.update({ where: { id: billId }, data, include: withCategory }));
}

async function removeBill(userId, billId) {
  await findOwned(prisma.bill, userId, billId);
  // Money already paid stays recorded as an expense.
  await prisma.bill.delete({ where: { id: billId } });
}

async function payBill(userId, billId, now = new Date()) {
  const bill = await findOwned(prisma.bill, userId, billId);
  if (isSettled(bill)) throw new AppError('ALREADY_PAID', 409, 'This bill is already paid');
  if (bill.stoppedAt) throw new AppError('BILL_STOPPED', 409, 'This subscription is turned off');

  return prisma.$transaction(async (tx) => {
    const expense = await tx.transaction.create({
      data: {
        userId,
        type: 'EXPENSE',
        amountPaise: bill.amountPaise,
        date: now,
        title: bill.title,
        categoryId: bill.categoryId,
        method: bill.method,
        source: 'MANUAL',
        // One payment per due date: paying the same due twice hits the unique key (409).
        fingerprint: `bill:${bill.id}:${istDayKey(bill.dueDate)}`,
      },
    });
    const updated = await tx.bill.update({
      where: { id: bill.id },
      data: {
        lastPaidAt: now,
        lastPaidDue: bill.dueDate,
        lastTransactionId: expense.id,
        dueDate: bill.repeat === 'NONE' ? bill.dueDate : addIstMonth(bill.dueDate, REPEAT_MONTHS[bill.repeat]),
      },
      include: withCategory,
    });
    return present(updated, now);
  });
}

async function unpayBill(userId, billId) {
  const bill = await findOwned(prisma.bill, userId, billId);
  if (!bill.lastPaidDue) throw new AppError('NOT_PAID', 409, 'There is no payment to undo');

  return prisma.$transaction(async (tx) => {
    if (bill.lastTransactionId) await tx.transaction.deleteMany({ where: { id: bill.lastTransactionId, userId } });
    const updated = await tx.bill.update({
      where: { id: bill.id },
      data: { dueDate: bill.lastPaidDue, lastPaidAt: null, lastPaidDue: null, lastTransactionId: null },
      include: withCategory,
    });
    return present(updated);
  });
}

module.exports = { listBills, createBill, updateBill, removeBill, payBill, unpayBill };
