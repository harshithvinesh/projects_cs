import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('trades (F10)', () => {
  let app;
  let me;
  let other;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'trades@example.com');
    other = await signup(request, app, 'trades-other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const BUY = { name: 'Banyan Motors', kind: 'STOCK', side: 'BUY', quantityMilli: 10000, pricePaise: 10000, date: '2026-05-04T06:30:00Z' };
  const call = (method, path, body, who = me) => request(app)[method](`/api/trades${path}`).set(who.auth).send(body);
  const book = async (who) => (await call('get', '', undefined, who)).body.data;
  const holding = async (name) => (await book()).holdings.find((h) => h.name === name);

  it('needs a login', async () => {
    expect((await request(app).get('/api/trades')).status).toBe(401);
  });

  it('starts empty', async () => {
    expect(await book()).toMatchObject({ holdings: [], trades: [], totals: { valuePaise: 0, investedPaise: 0, bookedPaise: 0, bookedFyPaise: 0 } });
  });

  it('a buy makes a holding, valued at what you paid until you type a price', async () => {
    const res = await call('post', '', { ...BUY, chargesPaise: 500 });
    expect(res.status).toBe(201);
    const h = await holding('Banyan Motors');
    expect(h).toMatchObject({ id: res.body.data.holdingId, kind: 'STOCK', heldMilli: 10000, investedPaise: 100500, pricePaise: 10000, valuePaise: 100000 });

    const priced = await call('patch', `/holdings/${h.id}`, { pricePaise: 12000 });
    expect(priced.status).toBe(200);
    expect(await holding('Banyan Motors')).toMatchObject({ pricePaise: 12000, valuePaise: 120000 });
    expect(await prisma.transaction.count({ where: { userId: me.user.id } })).toBe(0); // never counted as spending
  });

  it('buying the same name again adds to that holding', async () => {
    expect((await call('post', '', { ...BUY, name: ' banyan MOTORS', pricePaise: 11000, date: '2026-06-04T06:30:00Z' })).status).toBe(201);
    expect((await book()).holdings).toHaveLength(1);
    expect(await holding('Banyan Motors')).toMatchObject({ heldMilli: 20000, investedPaise: 210500, valuePaise: 240000 });
  });

  it('a sale books its profit, this financial year and in all', async () => {
    const { id } = await holding('Banyan Motors');
    const res = await call('post', '', { holdingId: id, side: 'SELL', quantityMilli: 10000, pricePaise: 13000, chargesPaise: 500, date: '2026-07-04T06:30:00Z' });
    expect(res.status).toBe(201);
    const { trades, totals } = await book();
    expect(trades[0]).toMatchObject({ id: res.body.data.id, name: 'Banyan Motors', side: 'SELL', amountPaise: 130000, bookedPaise: 29000 });
    expect(trades[1].bookedPaise).toBeNull();
    expect(totals).toMatchObject({ bookedPaise: 29000, investedPaise: 110000, valuePaise: 120000 });
    expect(await holding('Banyan Motors')).toMatchObject({ heldMilli: 10000, bookedPaise: 29000 });
  });

  it('leaves last year out of the financial-year profit', async () => {
    const old = { ...BUY, name: 'Coral Foods' };
    const { holdingId } = (await call('post', '', { ...old, date: '2020-05-04T06:30:00Z' })).body.data;
    const before = (await book()).totals;
    await call('post', '', { holdingId, side: 'SELL', quantityMilli: 6000, pricePaise: 11000, date: '2021-01-04T06:30:00Z' });
    const { totals } = await book();
    expect(totals.bookedPaise - before.bookedPaise).toBe(6000);
    expect(totals.bookedFyPaise).toBe(before.bookedFyPaise);
    await call('post', '', { holdingId, side: 'SELL', quantityMilli: 4000, pricePaise: 11000, date: new Date().toISOString() });
    expect((await book()).totals.bookedFyPaise).toBe(totals.bookedFyPaise + 4000);
    expect(await holding('Coral Foods')).toMatchObject({ heldMilli: 0, valuePaise: 0, bookedPaise: 10000 }); // sold out, still listed
  });

  it("won't sell more than you held on that day", async () => {
    const { id } = await holding('Banyan Motors');
    const sell = { holdingId: id, side: 'SELL', pricePaise: 13000 };
    for (const more of [{ quantityMilli: 10001, date: '2026-08-04T06:30:00Z' }, { quantityMilli: 1000, date: '2026-05-01T06:30:00Z' }]) {
      const res = await call('post', '', { ...sell, ...more });
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('quantityMilli');
    }
    const unknown = await call('post', '', { ...BUY, name: 'Never bought', side: 'SELL' });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details[0].field).toBe('name');
  });

  it('two sales at once cannot both take the last units', async () => {
    const { holdingId } = (await call('post', '', { ...BUY, name: 'Race Ltd' })).body.data;
    const sell = { holdingId, side: 'SELL', quantityMilli: 10000, pricePaise: 11000, date: '2026-06-04T06:30:00Z' };
    const both = await Promise.all([call('post', '', sell), call('post', '', sell)]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 400]);
  });

  it("deletes a trade, but not a buy whose units were sold", async () => {
    const { holdingId, id: buyId } = (await call('post', '', { ...BUY, name: 'Monsoon Power' })).body.data;
    const sale = (await call('post', '', { holdingId, side: 'SELL', quantityMilli: 4000, pricePaise: 9000, date: '2026-06-04T06:30:00Z' })).body.data;
    const refused = await call('delete', `/${buyId}`);
    expect(refused.status).toBe(409);
    expect(refused.body.error.code).toBe('TRADE_IN_USE');
    expect((await call('delete', `/${sale.id}`)).status).toBe(204);
    expect(await holding('Monsoon Power')).toMatchObject({ heldMilli: 10000, bookedPaise: 0 });
    expect((await call('delete', `/${buyId}`)).status).toBe(204);
    expect(await holding('Monsoon Power')).toBeUndefined(); // its last trade takes the holding along
  });

  it('rejects bad input', async () => {
    const tomorrow = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
    const bad = [
      [{ name: ' ' }, 'name'],
      [{ name: undefined }, 'name'],
      [{ kind: 'BOAT' }, 'kind'],
      [{ side: 'SHORT' }, 'side'],
      [{ quantityMilli: 0 }, 'quantityMilli'],
      [{ quantityMilli: 1.5 }, 'quantityMilli'],
      [{ pricePaise: 0 }, 'pricePaise'],
      [{ chargesPaise: -1 }, 'chargesPaise'],
      [{ quantityMilli: 1_000_000_000, pricePaise: 1_000_000 }, 'pricePaise'], // over ₹2 crore
      [{ date: tomorrow }, 'date'],
      [{ date: '0026-05-04' }, 'date'],
    ];
    for (const [change, field] of bad) {
      const res = await call('post', '', { ...BUY, ...change });
      expect(res.status, field).toBe(400);
      expect(res.body.error.details.map((d) => d.field)).toContain(`body.${field}`);
    }
    const { id } = await holding('Banyan Motors');
    expect((await call('patch', `/holdings/${id}`, { pricePaise: 0 })).status).toBe(400);
  });

  it("another user's records are 404 and stay out of their book", async () => {
    const mine = await book();
    const h = mine.holdings[0].id;
    expect((await call('post', '', { ...BUY, name: undefined, holdingId: h }, other)).status).toBe(404);
    expect((await call('patch', `/holdings/${h}`, { pricePaise: 1 }, other)).status).toBe(404);
    expect((await call('delete', `/${mine.trades[0].id}`, undefined, other)).status).toBe(404);
    expect((await book(other)).trades).toEqual([]);
    expect(await book()).toEqual(mine);
  });

  it('exports trades as CSV with the booked profit', async () => {
    const res = await request(app).get('/api/account/export/trades').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Banyan Motors,STOCK,SELL,10,130.00,5.00,1300.00,290.00');
  });

  it('Investor is a role you can pick', async () => {
    const res = await request(app).patch('/api/auth/preferences').set(me.auth).send({ roles: ['STUDENT', 'INVESTOR'] });
    expect(res.body.data.user.roles).toEqual(['STUDENT', 'INVESTOR']);
  });
});
