// Load the CommonJS app through Node's own require, so tests share one Prisma client with it.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export const { createApp } = require('../src/app.js');
export const prisma = require('../src/config/prisma.js');
export const { migrateExpenses } = require('../prisma/migrate-expenses.js');

export async function resetDb() {
  // Children first; Prisma emulates cascades on MongoDB, so be explicit.
  await prisma.importItem.deleteMany();
  await prisma.importJob.deleteMany();
  await prisma.purchaseItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.client.deleteMany();
  await prisma.category.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.user.deleteMany();
}
