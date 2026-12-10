import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// "YYYY-MM" for the IST month `n` months from now (negative = earlier).
function monthOffset(n) {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

describe('income targets (monthly keep target, carried forward)', () => {
  let app;
  let me;
  let other;
  const [m1, m2, m3] = [monthOffset(-6), monthOffset(-5), monthOffset(-4)];

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'target@example.com');
    other = await signup(request, app, 'target-other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const list = (query = {}, who = me) => request(app).get('/api/income-targets').query(query).set(who.auth);
  const put = (month, body, who = me) => request(app).put(`/api/income-targets/${month}`).set(who.auth).send(body);
  const del = (month, who = me) => request(app).delete(`/api/income-targets/${month}`).set(who.auth);

  it('lists the last 6 months up to this month, none set', async () => {
    const res = await list();
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(6);
    expect(res.body.data.at(-1).month).toBe(monthOffset(0));
    expect(res.body.data[0].month).toBe(monthOffset(-5));
    for (const e of res.body.data) expect(e).toEqual({ month: e.month, keepPaise: null, source: 'none', oneOff: false });
  });

  it('an every-month target carries forward to later months', async () => {
    const res = await put(m1, { keepPaise: 4000000, oneOff: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ month: m1, keepPaise: 4000000, source: 'set', oneOff: false });
    const got = (await list({ from: m1, to: m3 })).body.data;
    expect(got).toEqual([
      { month: m1, keepPaise: 4000000, source: 'set', oneOff: false },
      { month: m2, keepPaise: 4000000, source: 'carried', oneOff: false },
      { month: m3, keepPaise: 4000000, source: 'carried', oneOff: false },
    ]);
  });

  it('a one-off month keeps its own amount and later months skip it', async () => {
    expect((await put(m2, { keepPaise: 3000000, oneOff: true })).status).toBe(200);
    const got = (await list({ from: m1, to: m3 })).body.data;
    expect(got.map((e) => [e.keepPaise, e.source, e.oneOff])).toEqual([
      [4000000, 'set', false],
      [3000000, 'set', true],
      [4000000, 'carried', false],
    ]);
  });

  it('clearing a month makes it inherit again', async () => {
    expect((await del(m2)).status).toBe(204);
    const got = (await list({ from: m2, to: m2 })).body.data;
    expect(got).toEqual([{ month: m2, keepPaise: 4000000, source: 'carried', oneOff: false }]);
    expect((await del(m2)).status).toBe(204); // nothing to clear is fine
  });

  it('rejects bad months, amounts and ranges', async () => {
    for (const month of ['2026-13', '26-01', 'abc', monthOffset(-25), monthOffset(13)]) {
      expect((await put(month, { keepPaise: 100000, oneOff: false })).status).toBe(400);
    }
    for (const keepPaise of [0, 99, 1000000001, 'abc', 1.5]) {
      expect((await put(m1, { keepPaise, oneOff: false })).status).toBe(400);
    }
    expect((await put(m1, { keepPaise: 100000 })).status).toBe(400);
    expect((await list({ from: monthOffset(-24), to: monthOffset(0) })).status).toBe(400); // 25 months
    expect((await list({ from: monthOffset(0), to: monthOffset(-1) })).status).toBe(400);
    expect((await list({ from: '2026-1', to: monthOffset(0) })).status).toBe(400);
    expect((await request(app).get('/api/income-targets')).status).toBe(401);
  });

  it("another user's targets are never visible or changed", async () => {
    const theirs = (await list({ from: m1, to: m3 }, other)).body.data;
    expect(theirs.every((e) => e.source === 'none')).toBe(true);
    expect((await put(m1, { keepPaise: 999900, oneOff: false }, other)).status).toBe(200);
    expect((await del(m1, other)).status).toBe(204);
    expect((await list({ from: m1, to: m1 })).body.data[0].keepPaise).toBe(4000000);
  });

  it("the demo account can't save or clear a target", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    const res = await put(monthOffset(0), { keepPaise: 100000, oneOff: false }, demo);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_READ_ONLY');
    expect((await del(monthOffset(0), demo)).status).toBe(403);
    expect((await list({}, demo)).status).toBe(200);
  });

  it('exports targets as CSV and deletes them with the account', async () => {
    const csv = await request(app).get('/api/account/export/targets').set(me.auth);
    expect(csv.status).toBe(200);
    const lines = csv.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('month,keep_inr,keep_paise,one_off');
    expect(lines[1]).toBe(`${m1},40000.00,4000000,false`);
    const gone = await request(app).delete('/api/account').set(me.auth).send({ email: 'target@example.com', password: 'password-123' });
    expect(gone.status).toBe(204);
    expect(await prisma.incomeTarget.count({ where: { userId: me.user.id } })).toBe(0);
  });
});
