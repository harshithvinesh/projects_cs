import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// PRD F13: TDS clients deducted, per client, for a date range (the Overview asks for the current FY).
describe('dashboard TDS totals', () => {
  let app;
  let me;
  let other;
  // FY 2026–27 in IST: 1 Apr 2026 00:00 → 1 Apr 2027 00:00.
  const FY = { from: '2026-03-31T18:30:00.000Z', to: '2027-03-31T18:30:00.000Z' };
  const NEXT_FY = { from: '2027-03-31T18:30:00.000Z', to: '2028-03-31T18:30:00.000Z' };
  const tdsFor = (range, who = me) => request(app).get('/api/dashboard/tds').query(range).set(who.auth);

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'tds-totals@example.com');
    other = await signup(request, app, 'tds-totals-other@example.com');
    const client = async (who, name) => (await request(app).post('/api/clients').set(who.auth).send({ name })).body.data;
    const session = (who, clientId, body) =>
      request(app).post('/api/consultations').set(who.auth).send({ clientId, date: '2026-11-20T06:00:00Z', ...body });

    const acme = await client(me, 'Acme Pvt Ltd');
    const ravi = await client(me, 'Ravi & Co');
    await session(me, acme.id, { feePaise: 300000, status: 'PAID' }); // TDS 30000
    await session(me, ravi.id, { feePaise: 50000, status: 'PAID' }); // TDS 5000
    await session(me, ravi.id, { feePaise: 90000 }); // UNPAID, TDS 9000: not counted
    await session(me, ravi.id, { feePaise: 10000, tdsPaise: 0, status: 'PAID' }); // no TDS: not listed
    // 31 Mar 2027 23:30 IST: still FY 2026–27.
    await session(me, acme.id, { feePaise: 100000, status: 'PAID', date: '2027-03-31T18:00:00Z' }); // TDS 10000
    const theirs = await client(other, 'Acme Pvt Ltd');
    await session(other, theirs.id, { feePaise: 990000, status: 'PAID' });
  });
  afterAll(() => prisma.$disconnect());

  it('sums TDS on paid sessions per client, largest first', async () => {
    const res = await tdsFor(FY);
    expect(res.status).toBe(200);
    const names = res.body.data.clients.map((c) => [c.name, c.tdsPaise]);
    expect(names).toEqual([
      ['Acme Pvt Ltd', 40000],
      ['Ravi & Co', 5000],
    ]);
    expect(res.body.data.totalPaise).toBe(45000);
    expect(res.body.data.clients[0].clientId).toEqual(expect.any(String));
  });

  it('counts a session at 31 Mar 23:30 IST in the year that is ending', async () => {
    expect((await tdsFor(NEXT_FY)).body.data).toEqual({ totalPaise: 0, clients: [] });
  });

  it("never counts another user's sessions", async () => {
    const theirs = (await tdsFor(FY, other)).body.data;
    expect(theirs.totalPaise).toBe(99000);
    expect(theirs.clients).toHaveLength(1);
  });

  it('needs a valid range and a login', async () => {
    expect((await tdsFor({ from: FY.from })).status).toBe(400);
    expect((await tdsFor({ from: FY.to, to: FY.from })).status).toBe(400);
    expect((await request(app).get('/api/dashboard/tds').query(FY)).status).toBe(401);
  });
});
