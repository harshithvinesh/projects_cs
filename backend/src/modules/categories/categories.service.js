const prisma = require('../../config/prisma');
const { findOwned } = require('../../lib/common');

function list(userId) {
  return prisma.category.findMany({ where: { userId }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
}

function create(userId, data) {
  // Duplicate name → Prisma P2002 → 409 via the error handler.
  return prisma.category.create({ data: { rules: [], ...data, userId } });
}

async function update(userId, categoryId, data) {
  await findOwned(prisma.category, userId, categoryId);
  return prisma.category.update({ where: { id: categoryId }, data });
}

async function remove(userId, categoryId) {
  await findOwned(prisma.category, userId, categoryId);
  // Transactions and purchase items keep existing with categoryId = null (onDelete: SetNull).
  await prisma.category.delete({ where: { id: categoryId } });
}

module.exports = { list, create, update, remove };
