import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createRequire } from 'node:module';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const require = createRequire(import.meta.url);
const { istMonthStart, currentFyStart, yearRange } = require('../../lib/dates.js');

// A time written in India time, as an ISO instant.
const ist = (s) => new Date(`${s}+05:30`).toISOString();

describe('yearRange', () => {
  it('runs April to March and stops comparing at the current month', () => {
    const r = yearRange(2026, new Date(ist('2026-12-06T12:00')));
    expect(r.from).toEqual(istMonthStart(2026, 3)); // 1 Apr 2026 (months are 0-based)
    expect(r.to).toEqual(istMonthStart(2027, 3));
    expect(r.compareTo).toEqual(istMonthStart(2027, 0)); // the month after December
    expect(r.monthsIn).toBe(9);
  });
  it('compares a whole past year', () => {
    const r = yearRange(2025, new Date(ist('2026-12-06T12:00')));
    expect(r.compareTo).toEqual(r.to);
    expect(r.monthsIn).toBe(12);
  });
  it('turns over on 1 April India time', () => {
    expect(currentFyStart(new Date(ist('2027-03-31T23:59')))).toBe(2026);
    expect(currentFyStart(new Date(ist('2027-04-01T00:00')))).toBe(2027);
  });
});

describe('GET /api/dashboard/year', () => {
  let app;
  let me;
  let other;
  let year;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'year@example.com');
    other = await signup(request, app, 'year-noise@example.com');

    const ravi = (await request(app).post('/api/clients').set(me.auth).send({ name: 'Ravi', tdsRateBp: 1000 })).body.data;
    await request(app)
      .post('/api/consultations')
      .set(me.auth)
      .send({ clientId: ravi.id, date: ist('2025-05-10T11:00'), feePaise: 1_000_000, tdsPaise: 100_000, status: 'PAID' });

    const add = (who, body) => request(app).post('/api/transactions').set(who.auth).send(body);
    const spend = (date, amountPaise, cat) =>
      add(me, { type: 'EXPENSE', date: ist(date), amountPaise, title: 'Spend', categoryId: me.categories[cat].id });
    await add(me, { type: 'INCOME', date: ist('2025-05-12T10:00'), amountPaise: 200_000, title: 'Refund from friend' });
    await spend('2025-05-01T09:00', 300_000, 'Rent');
    await spend('2025-06-07T21:30', 50_000, 'Food'); // a Saturday evening
    await spend('2026-03-31T23:50', 40_000, 'Food'); // last minutes of FY 2025
    await spend('2025-04-01T04:00', 10_000, 'Food'); // a Tuesday, first minute of the 4–8 slot
    await spend('2024-06-10T12:00', 25_000, 'Food'); // FY 2024, for the comparison
    await add(other, { type: 'EXPENSE', date: ist('2025-05-01T09:00'), amountPaise: 999_999, title: 'Not mine' });

    const res = await request(app).get('/api/dashboard/year?fy=2025').set(me.auth);
    expect(res.status).toBe(200);
    year = res.body.data;
  });
  afterAll(() => prisma.$disconnect());

  it('returns 12 April–March months with earned, spent and the top category', () => {
    expect(year.months).toHaveLength(12);
    expect(year.months[0].month).toBe('2025-04');
    expect(year.months[11].month).toBe('2026-03');
    expect(year.months[1]).toMatchObject({ earnedPaise: 1_100_000, spentPaise: 300_000, topCategory: { name: 'Rent', spentPaise: 300_000 } });
    expect(year.months[11].spentPaise).toBe(40_000);
    expect(year.months[3].topCategory).toBeNull();
  });

  it('totals the year and counts clients and sessions', () => {
    expect(year.totals).toEqual({ earnedPaise: 1_100_000, spentPaise: 400_000, savedPaise: 700_000 });
    expect(year).toMatchObject({ fy: 2025, clients: 1, consultations: 1, monthsIn: 12, tdsPaise: 100_000 });
  });

  it('compares categories with the same months of the previous FY', () => {
    expect(year.categories[0]).toMatchObject({ name: 'Rent', spentPaise: 300_000, lastYearPaise: 0 });
    expect(year.categories.find((c) => c.name === 'Food')).toMatchObject({ spentPaise: 100_000, lastYearPaise: 25_000 });
  });

  it('splits client earnings after TDS from other income', () => {
    expect(year.clientEarnings).toEqual([expect.objectContaining({ name: 'Ravi', earnedPaise: 900_000 })]);
    expect(year.otherIncomePaise).toBe(200_000);
  });

  it('buckets expenses by India-time weekday and 4-hour slot', () => {
    expect(year.heat).toHaveLength(7);
    expect(year.heat.every((row) => row.length === 6)).toBe(true);
    expect(year.heat[5][5]).toBe(50_000); // Saturday, 20–24
    expect(year.heat[1][1]).toBe(10_000); // Tuesday, 4–8
  });

  it("never includes another user's records", () => {
    expect(JSON.stringify(year)).not.toContain('999999');
    expect(year.totals.spentPaise).toBe(400_000);
  });

  it('rejects a year before 2000, after the current FY, or not a number', async () => {
    for (const fy of ['1999', String(currentFyStart() + 1), 'abc']) {
      const res = await request(app).get(`/api/dashboard/year?fy=${fy}`).set(me.auth);
      expect(res.status).toBe(400);
    }
  });

  it('defaults to the current FY', async () => {
    const res = await request(app).get('/api/dashboard/year').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.fy).toBe(currentFyStart());
    expect(res.body.data.months).toHaveLength(12);
  });

  it('needs a login', async () => {
    expect((await request(app).get('/api/dashboard/year')).status).toBe(401);
  });
});
