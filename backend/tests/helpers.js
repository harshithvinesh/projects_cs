// Load the CommonJS app through Node's own require, so tests share one Prisma client with it.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export const { createApp } = require('../src/app.js');
export const prisma = require('../src/config/prisma.js');
export const { migrateExpenses } = require('../prisma/migrate-expenses.js');

// Register + log in; returns an auth header and the user's categories by name.
export async function signup(request, app, email) {
  await request(app).post('/api/auth/register').send({ email, password: 'password-123' });
  const login = await request(app).post('/api/auth/login').send({ email, password: 'password-123' });
  const auth = { Authorization: `Bearer ${login.body.data.token}` };
  const cats = await request(app).get('/api/categories').set(auth);
  const categories = Object.fromEntries(cats.body.data.map((c) => [c.name, c]));
  return { auth, user: login.body.data.user, categories };
}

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
