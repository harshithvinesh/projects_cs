const { randomUUID } = require('node:crypto');
const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned, pageArgs, pageResult } = require('../../lib/common');

const withDetails = { category: true, items: true };

// Every category id the caller sends must be one of their own.
async function assertOwnCategories(userId, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return;
  const count = await prisma.category.count({ where: { userId, id: { in: unique } } });
  if (count !== unique.length) {
    throw new AppError('VALIDATION_ERROR', 400, 'Unknown category', [
      { field: 'body.categoryId', message: 'Category not found' },
    ]);
  }
}

async function list(userId, { from, to, type, categoryId, q, limit, cursor }) {
  const where = { userId };
  if (type) where.type = type;
  if (categoryId) where.categoryId = categoryId;
  if (from || to) where.date = { ...(from && { gte: from }), ...(to && { lt: to }) };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { merchant: { contains: q, mode: 'insensitive' } },
    ];
  }
  const rows = await prisma.transaction.findMany({
    where,
    include: withDetails,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    ...pageArgs({ limit, cursor }),
  });
  return pageResult(rows, limit);
}

async function get(userId, txId) {
  return findOwned(prisma.transaction, userId, txId, { include: withDetails });
}

async function create(userId, { items = [], ...data }, source = 'MANUAL') {
  await assertOwnCategories(userId, [data.categoryId, ...items.map((i) => i.categoryId)]);
  return prisma.transaction.create({
    data: {
      ...data,
      userId,
      source,
      fingerprint: `manual:${randomUUID()}`, // manual entries may legitimately repeat
      items: { create: items.map((i) => ({ ...i, userId })) },
    },
    include: withDetails,
  });
}

async function update(userId, txId, data) {
  await findOwned(prisma.transaction, userId, txId);
  await assertOwnCategories(userId, [data.categoryId]);
  if (data.amountPaise === undefined) return prisma.transaction.update({ where: { id: txId }, data, include: withDetails });
  const [updated] = await prisma.$transaction([
    prisma.transaction.update({ where: { id: txId }, data, include: withDetails }),
    // The expense for a bought planned buy is its price paid (kept inside PlannedBuy's CHECK range).
    prisma.plannedBuy.updateMany({
      where: { userId, transactionId: txId },
      data: { paidPaise: Math.min(Math.max(data.amountPaise, 100), 1_000_000_000) },
    }),
  ]);
  return updated;
}

async function remove(userId, txId) {
  await findOwned(prisma.transaction, userId, txId);
  await prisma.$transaction([
    // A paid consultation whose income is deleted goes back to unpaid.
    prisma.consultation.updateMany({
      where: { userId, transactionId: txId },
      data: { status: 'UNPAID', transactionId: null },
    }),
    // A planned buy whose expense is deleted goes back to not bought, so the Budget card stops subtracting its savings.
    prisma.plannedBuy.updateMany({
      where: { userId, transactionId: txId },
      data: { boughtAt: null, paidPaise: null, transactionId: null },
    }),
    prisma.transaction.delete({ where: { id: txId } }), // items cascade
  ]);
}

module.exports = { list, get, create, update, remove, assertOwnCategories };
