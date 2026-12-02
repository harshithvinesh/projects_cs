// Load the CommonJS app through Node's own require, so tests share one Prisma client with it.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export const { createApp } = require('../src/app.js');
export const prisma = require('../src/config/prisma.js');
export const { migrateExpenses } = require('../prisma/migrate-expenses.js');

// Turn a login response's Set-Cookie into a Cookie header for later requests.
export function authFrom(loginResponse) {
  const cookie = (loginResponse.headers['set-cookie'] || []).find((c) => c.startsWith('token='));
  if (!cookie) throw new Error('login did not set the token cookie');
  return { Cookie: cookie.split(';')[0] };
}

// Register + log in; returns an auth header and the user's categories by name.
export async function signup(request, app, email) {
  await request(app).post('/api/auth/register').send({ email, password: 'password-123' });
  const login = await request(app).post('/api/auth/login').send({ email, password: 'password-123' });
  const auth = authFrom(login);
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
