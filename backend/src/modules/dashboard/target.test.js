import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const require = createRequire(import.meta.url);
const { targetOverview } = require('./dashboard.service.js');

// Income target card numbers (spec: docs/superpowers/specs/2026-12-10-income-target-design.md §4).
describe('dashboard target overview', () => {
  let app;
  let me;
  let other;
  const target = (query = {}, who = me) => request(app).get('/api/dashboard/target').query(query).set(who.auth);
  const client = async (who, name) => (await request(app).post('/api/clients').set(who.auth).send({ name })).body.data;
  const session = (who, clientId, body) =>
    request(app).post('/api/consultations').set(who.auth).send({ clientId, date: new Date().toISOString(), ...body });

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'target-card@example.com');
    other = await signup(request, app, 'target-card-other@example.com');
    const acme = (await client(me, 'Acme Pvt Ltd')).id;
    await session(me, acme, { feePaise: 500000, tdsPaise: 50000, status: 'PAID' });
    await session(me, acme, { feePaise: 500000, tdsPaise: 50000, status: 'PAID' });
    await session(me, acme, { feePaise: 400000, tdsPaise: 40000 }); // UNPAID
    await session(me, acme, { feePaise: 900000, tdsPaise: 0, status: 'CANCELLED' });
  });
  afterAll(() => prisma.$disconnect());

  it('sums billed, received and owed this month; cancelled never counts', async () => {
    const res = await target();
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.billedPaise).toBe(1400000);
    expect(d.receivedPaise).toBe(900000);
    expect(d.owedPaise).toBe(360000);
    expect(d.avgFeePaise).toBe(466667);
  });

  it('with no target, shows billed but nothing to aim for', async () => {
    const d = (await target()).body.data;
    expect(d.estimate).toBe('no_target');
    expect(d.keepPaise).toBeNull();
    expect(d.billedPaise).toBeGreaterThan(0);
    expect(d.neededPaise).toBeNull();
    expect(d.sessionsMore).toBeNull();
    expect(d.pace).toBeNull();
  });

  it('works out billing needed, sessions to go and pace for a keep target', async () => {
    const d = (await target({ keepPaise: 5000000 })).body.data;
    expect(d.estimate).toBe('ok');
    expect(d.keepPaise).toBe(5000000);
    expect(d.neededPaise).toBe(5000000);
    expect(d.ratePct).toBe(0);
    expect(d.estTaxPaise).toBe(0);
    expect(d.keptSoFarPaise).toBe(1400000);
    expect(d.sessionsMore).toBe(Math.ceil((5000000 - 1400000) / 466667));
    expect(d.pace).toEqual({ expectedPaise: expect.any(Number), daysElapsed: expect.any(Number), daysInMonth: expect.any(Number), onPace: expect.any(Boolean) });
    expect(d.ratesFy).toMatch(/^\d{4}-\d{2}$/);
  });

  it('uses the saved target when there is one', async () => {
    const month = d0Month();
    expect((await request(app).put(`/api/income-targets/${month}`).set(me.auth).send({ keepPaise: 3000000, oneOff: false })).status).toBe(200);
    const d = (await target()).body.data;
    expect(d.keepPaise).toBe(3000000);
    expect(d.source).toBe('set');
    expect(d.estimate).toBe('ok');
  });

  it('says 0 more sessions once billed passes what is needed', async () => {
    expect((await target({ keepPaise: 100000 })).body.data.sessionsMore).toBe(0);
  });

  it('gives no session count without sessions in the last 90 days', async () => {
    const old = await signup(request, app, 'target-old@example.com');
    const c = (await client(old, 'Old Client')).id;
    const longAgo = new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString();
    await session(old, c, { feePaise: 500000, status: 'PAID', date: longAgo });
    const d = (await target({ keepPaise: 5000000 }, old)).body.data;
    expect(d.avgFeePaise).toBeNull();
    expect(d.sessionsMore).toBeNull();
    expect(d.billedPaise).toBe(0);
  });

  it('counts pace in IST days, from the 1st to the last day', async () => {
    const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
    const y = ist.getUTCFullYear();
    const m = ist.getUTCMonth();
    const first = new Date(Date.UTC(y, m, 1, 10, 0) - 5.5 * 3600 * 1000); // 1st, 10:00 IST
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const last = new Date(Date.UTC(y, m, days, 23, 0) - 5.5 * 3600 * 1000); // last day, 23:00 IST
    const a = await targetOverview(me.user.id, { keepPaise: 5000000 }, first);
    expect(a.pace.daysElapsed).toBe(1);
    expect(a.pace.daysInMonth).toBe(days);
    const b = await targetOverview(me.user.id, { keepPaise: 5000000 }, last);
    expect(b.pace.daysElapsed).toBe(days);
    expect(b.pace.expectedPaise).toBe(b.neededPaise);
  });

  it("never counts another user's sessions", async () => {
    const d = (await target({ keepPaise: 5000000 }, other)).body.data;
    expect(d.billedPaise).toBe(0);
    expect(d.receivedPaise).toBe(0);
    expect(d.avgFeePaise).toBeNull();
    expect(d.pace.onPace).toBe(d.pace.expectedPaise === 0);
  });

  it('rejects a bad keepPaise and needs a login', async () => {
    expect((await target({ keepPaise: 5 })).status).toBe(400);
    expect((await target({ keepPaise: 'abc' })).status).toBe(400);
    expect((await request(app).get('/api/dashboard/target')).status).toBe(401);
  });
});

function d0Month() {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
}
