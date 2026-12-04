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
  // Every table hangs off User with ON DELETE CASCADE, so emptying User empties the rest.
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User" CASCADE');
}

// Rate limits count in fixed clock-minute windows (src/lib/pgRateStore.js). A test that fires a
// burst and expects the limit must not straddle a minute edge, or the count starts over midway.
export async function awayFromMinuteEdge(marginMs = 5000) {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < marginMs) await new Promise((resolve) => setTimeout(resolve, left + 50));
}
