// Load the CommonJS app through Node's own require, so tests share one Prisma client with it.
import { createRequire } from 'node:module';
import { createClerkMock } from './clerkMock.js';

const require = createRequire(import.meta.url);

const { createApp: realCreateApp } = require('../src/app.js');
export const prisma = require('../src/config/prisma.js');
export const { migrateExpenses } = require('../prisma/migrate-expenses.js');
const { isDemoEmail, DEMO_EMAIL } = require('../src/lib/demo.js');
const { DEFAULT_CATEGORIES } = require('../src/lib/defaultCategories.js');

export const testClerk = createClerkMock();
let seq = 0;

export function createApp(opts = {}) {
  return realCreateApp({ clerk: testClerk, ...opts });
}

// Turn a demo login response's Set-Cookie into a Cookie header for later requests.
export function authFrom(loginResponse) {
  const cookie = (loginResponse.headers['set-cookie'] || []).find((c) => c.startsWith('token='));
  if (!cookie) throw new Error('login did not set the token cookie');
  return { Cookie: cookie.split(';')[0] };
}

// Sign in as a Clerk user (or the demo account via /api/auth/demo); returns auth header, user, and categories.
export async function signup(request, app, email) {
  if (isDemoEmail(email)) {
    await prisma.user.create({
      data: {
        email: DEMO_EMAIL,
        username: 'demo',
        name: 'Demo Consultant',
        categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })) },
      },
    });
    const login = await request(app).post('/api/auth/demo').send({});
    if (login.status !== 200) throw new Error(`demo login failed with ${login.status}`);
    const auth = authFrom(login);
    const cats = await request(app).get('/api/categories').set(auth);
    const categories = Object.fromEntries(cats.body.data.map((c) => [c.name, c]));
    return { auth, user: login.body.data.user, categories };
  }

  seq += 1;
  const clerkUserId = `user_test_${seq}`;
  testClerk.users.seed(clerkUserId, { email: email.toLowerCase(), verified: true });
  const token = testClerk.signToken(clerkUserId);
  const auth = { Authorization: `Bearer ${token}` };
  const me = await request(app).get('/api/auth/me').set(auth);
  if (me.status !== 200) throw new Error(`signup /auth/me failed with ${me.status}`);
  const cats = await request(app).get('/api/categories').set(auth);
  const categories = Object.fromEntries(cats.body.data.map((c) => [c.name, c]));
  return { auth, user: me.body.data.user, categories, clerkUserId, token };
}

export async function resetDb() {
  testClerk.users.clear();
  // Every table hangs off User with ON DELETE CASCADE, so emptying User empties the rest.
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User" CASCADE');
}

// Rate limits count in fixed clock-minute windows (src/lib/pgRateStore.js). A test that fires a
// burst and expects the limit must not straddle a minute edge, or the count starts over midway.
export async function awayFromMinuteEdge(marginMs = 5000) {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < marginMs) await new Promise((resolve) => setTimeout(resolve, left + 50));
}
