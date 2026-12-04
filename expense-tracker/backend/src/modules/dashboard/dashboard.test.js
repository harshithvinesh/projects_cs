import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createRequire } from 'node:module';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const require = createRequire(import.meta.url);
const { istMonthKey, istMonthStart, toIstFields } = require('../../lib/dates.js');

const HOUR = 60 * 1000; // 1 minute after the month starts: inside the month, but before "now" in practice

describe('IST date helpers', () => {
  it('puts 30 Nov 19:00 UTC (= 1 Dec 00:30 IST) in December', () => {
    expect(istMonthKey(new Date('2026-11-30T19:00:00Z'))).toBe('2026-12');
    expect(istMonthKey(new Date('2026-11-30T18:00:00Z'))).toBe('2026-11');
  });
  it('starts an IST month at 18:30 UTC the previous day', () => {
    expect(istMonthStart(2026, 11).toISOString()).toBe('2026-11-30T18:30:00.000Z');
  });
});

describe('dashboard', () => {
  let app;
  let me;
  let other;
  const now = new Date();
  const { year, month } = toIstFields(now);
  const thisMonth = new Date(istMonthStart(year, month).getTime() + HOUR); // safely inside this month
  const lastMonth = new Date(istMonthStart(year, month - 1).getTime() + HOUR);

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'me@example.com');
    other = await signup(request, app, 'noise@example.com');

    // 0% TDS, so income equals the full fee in these totals (TDS has its own tests).
    const client = async (name) => (await request(app).post('/api/clients').set(me.auth).send({ name, tdsRateBp: 0 })).body.data;
    const ravi = await client('Ravi');
    const meena = await client('Meena');
    const book = (c, date, feePaise, status = 'PAID') =>
      request(app).post('/api/consultations').set(me.auth).send({ clientId: c.id, date, feePaise, status });

    // This month: 3 sessions with 2 clients (₹3,000 + ₹2,000 paid, ₹1,000 unpaid), 1 cancelled.
    await book(ravi, thisMonth, 300000);
    await book(ravi, thisMonth, 200000);
    await book(meena, thisMonth, 100000, 'UNPAID');
    await book(meena, thisMonth, 999999, 'CANCELLED');
    // Last month: 1 session, ₹2,500.
    await book(meena, lastMonth, 250000);

    const spend = (who, body) => request(app).post('/api/transactions').set(who.auth).send({ type: 'EXPENSE', ...body });
    await spend(me, { amountPaise: 120000, date: thisMonth, title: 'Rent share', categoryId: me.categories.Rent.id });
    await spend(me, {
      amountPaise: 45000,
      date: now,
      title: 'Headphones',
      categoryId: me.categories.Shopping.id,
      items: [{ name: 'Headphones', unitPricePaise: 45000 }],
    });
    await spend(me, { amountPaise: 100000, date: lastMonth, title: 'Old spend' });
    // Another user's data must never leak into my numbers.
    await spend(other, { amountPaise: 777777, date: now, title: 'Not mine' });
  });
  afterAll(() => prisma.$disconnect());

  it('summarises the current IST month and compares with last month', async () => {
    const res = await request(app).get('/api/dashboard/summary').set(me.auth);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.clients).toBe(2); // Ravi + Meena (cancelled excluded)
    expect(d.consultations).toBe(3);
    expect(d.earnedPaise).toBe(500000);
    expect(d.spentPaise).toBe(165000);
    expect(d.savedPaise).toBe(335000);
    expect(d.previous.earnedPaise).toBe(250000);
    expect(d.change.earned).toBe(100); // ₹2,500 → ₹5,000
  });

  it('accepts a custom range', async () => {
    const res = await request(app)
      .get(`/api/dashboard/summary?from=${lastMonth.toISOString()}&to=${istMonthStart(year, month).toISOString()}`)
      .set(me.auth);
    expect(res.body.data.earnedPaise).toBe(250000);
    expect(res.body.data.spentPaise).toBe(100000);

    const half = await request(app).get(`/api/dashboard/summary?from=${lastMonth.toISOString()}`).set(me.auth);
    expect(half.status).toBe(400);
  });

  it('returns a monthly trend, oldest first, ending with this month', async () => {
    const res = await request(app).get('/api/dashboard/trend?months=3').set(me.auth);
    const rows = res.body.data;
    expect(rows).toHaveLength(3);
    expect(rows[2].month).toBe(istMonthKey(now));
    expect(rows[2]).toMatchObject({ clients: 2, consultations: 3, earnedPaise: 500000, spentPaise: 165000 });
    expect(rows[1]).toMatchObject({ clients: 1, consultations: 1, earnedPaise: 250000 });
  });

  it('shows the latest purchase with its items', async () => {
    const res = await request(app).get('/api/dashboard/latest-purchase').set(me.auth);
    expect(res.body.data.title).toBe('Headphones');
    expect(res.body.data.items[0].name).toBe('Headphones');
  });

  it('lists recent purchases with a 30-day spend line per category', async () => {
    const res = await request(app).get('/api/dashboard/recent-purchases?limit=5').set(me.auth);
    const rows = res.body.data;
    expect(rows.map((r) => r.title)).toEqual(['Headphones', 'Rent share', 'Old spend']);
    expect(rows[0].spark).toHaveLength(30);
    expect(rows[0].spark.at(-1)).toBe(45000); // today
    expect(rows[2].spark).toBeNull(); // uncategorised
    expect(JSON.stringify(rows)).not.toContain('Not mine');
  });

  it('lists top spending categories for the period, largest first', async () => {
    const res = await request(app).get('/api/dashboard/categories').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { categoryId: me.categories.Rent.id, name: 'Rent', spentPaise: 120000 },
      { categoryId: me.categories.Shopping.id, name: 'Shopping', spentPaise: 45000 },
    ]); // no income, nothing of the other user's

    const one = await request(app).get('/api/dashboard/categories?limit=1').set(me.auth);
    expect(one.body.data).toHaveLength(1);

    const last = await request(app)
      .get(`/api/dashboard/categories?from=${lastMonth.toISOString()}&to=${istMonthStart(year, month).toISOString()}`)
      .set(me.auth);
    expect(last.body.data).toEqual([{ categoryId: null, name: 'Uncategorized', spentPaise: 100000 }]);

    const half = await request(app).get(`/api/dashboard/categories?from=${lastMonth.toISOString()}`).set(me.auth);
    expect(half.status).toBe(400);
  });

  it('requires login', async () => {
    expect((await request(app).get('/api/dashboard/summary')).status).toBe(401);
  });
});
