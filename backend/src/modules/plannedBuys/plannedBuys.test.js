import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// "YYYY-MM" for the IST month `n` months from now (negative = earlier).
function monthOffset(n) {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

describe('planned buys (saving up month by month)', () => {
  let app;
  let me;
  let other;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'buys@example.com');
    other = await signup(request, app, 'buys-other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const base = '/api/planned-buys';
  const list = (who = me) => request(app).get(base).set(who.auth);
  const create = (body, who = me) => request(app).post(base).set(who.auth).send(body);
  const laptop = () => ({ name: 'Laptop', pricePaise: 6_000_000, buyBy: monthOffset(2) });

  it('creates an item and plans an even monthly set-aside', async () => {
    const res = await create(laptop());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Laptop', status: 'saving', monthsLeft: 3, plannedPaise: 2_000_000, savedPaise: 0, tickedPaise: null });
    const l = await list();
    expect(l.status).toBe(200);
    expect(l.body.data.items).toHaveLength(1);
    expect(l.body.data.totals).toEqual({ setAsidePaise: 2_000_000, coveredPaise: 0 });
  });

  it('rejects bad input', async () => {
    expect((await create({ ...laptop(), pricePaise: 99 })).status).toBe(400);
    expect((await create({ ...laptop(), buyBy: monthOffset(-1) })).status).toBe(400);
    expect((await create({ ...laptop(), buyBy: monthOffset(61) })).status).toBe(400);
    expect((await create({ ...laptop(), name: '   ' })).status).toBe(400);
  });

  it('allows at most 20 open items', async () => {
    const extra = await signup(request, app, 'buys-many@example.com');
    for (let i = 0; i < 20; i += 1) expect((await create({ ...laptop(), name: `Thing ${i}` }, extra)).status).toBe(201);
    const res = await create(laptop(), extra);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TOO_MANY');
  });

  it('ticks, limits and undoes this month’s set-aside', async () => {
    const item = (await create({ name: 'Desk', pricePaise: 2_400_000, buyBy: monthOffset(2) })).body.data;
    const url = `${base}/${item.id}/set-aside`;
    const tick = await request(app).put(url).set(me.auth).send({ amountPaise: 900_000 });
    expect(tick.status).toBe(200);
    expect(tick.body.data).toMatchObject({ tickedPaise: 900_000, savedPaise: 900_000, plannedPaise: 800_000 });
    expect((await request(app).put(url).set(me.auth).send({ amountPaise: 2_400_100 })).status).toBe(400);
    const undo = await request(app).delete(url).set(me.auth);
    expect(undo.status).toBe(200);
    expect(undo.body.data.tickedPaise).toBeNull();
    expect((await request(app).delete(url).set(me.auth)).status).toBe(404);
  });

  it('bought records one expense; undo removes it; buying again works', async () => {
    const item = (await create({ name: 'Headphones', pricePaise: 800_000, buyBy: monthOffset(0) })).body.data;
    const url = `${base}/${item.id}/bought`;
    const bought = await request(app).post(url).set(me.auth).send({ paidPaise: 750_000 });
    expect(bought.status).toBe(200);
    expect(bought.body.data).toMatchObject({ status: 'bought', paidPaise: 750_000 });
    const tx = await prisma.transaction.findMany({ where: { title: 'Headphones' } });
    expect(tx).toHaveLength(1);
    expect(tx[0]).toMatchObject({ type: 'EXPENSE', amountPaise: 750_000, source: 'MANUAL' });
    expect((await request(app).post(url).set(me.auth).send({ paidPaise: 750_000 })).status).toBe(409);
    expect((await request(app).patch(`${base}/${item.id}`).set(me.auth).send({ name: 'Cans' })).status).toBe(409);

    const undo = await request(app).delete(url).set(me.auth);
    expect(undo.status).toBe(200);
    expect(undo.body.data.status).not.toBe('bought');
    expect(await prisma.transaction.count({ where: { title: 'Headphones' } })).toBe(0);
    expect((await request(app).delete(url).set(me.auth)).status).toBe(409);
    expect((await request(app).post(url).set(me.auth).send({ paidPaise: 800_000 })).status).toBe(200);
  });

  it('deleting the bought expense reopens the item; editing its amount updates the price paid', async () => {
    const item = (await create({ name: 'Monitor', pricePaise: 1_500_000, buyBy: monthOffset(0) })).body.data;
    await request(app).post(`${base}/${item.id}/bought`).set(me.auth).send({ paidPaise: 1_500_000 });
    const tx = await prisma.transaction.findFirst({ where: { title: 'Monitor' } });

    expect((await request(app).patch(`/api/transactions/${tx.id}`).set(me.auth).send({ amountPaise: 1_400_000 })).status).toBe(200);
    let row = (await list()).body.data.items.find((i) => i.id === item.id);
    expect(row.paidPaise).toBe(1_400_000);

    expect((await request(app).delete(`/api/transactions/${tx.id}`).set(me.auth)).status).toBe(204);
    row = (await list()).body.data.items.find((i) => i.id === item.id);
    expect(row).toMatchObject({ status: 'saving', paidPaise: null, boughtAt: null });
  });

  it('edits an item and deletes it with its set-asides', async () => {
    const item = (await create({ name: 'Chair', pricePaise: 1_200_000, buyBy: monthOffset(1) })).body.data;
    const edit = await request(app).patch(`${base}/${item.id}`).set(me.auth).send({ pricePaise: 1_000_000 });
    expect(edit.status).toBe(200);
    expect(edit.body.data.pricePaise).toBe(1_000_000);
    await request(app).put(`${base}/${item.id}/set-aside`).set(me.auth).send({ amountPaise: 500_000 });
    expect((await request(app).delete(`${base}/${item.id}`).set(me.auth)).status).toBe(204);
    expect(await prisma.setAside.count({ where: { plannedBuyId: item.id } })).toBe(0);
  });

  it("another user's item is not found", async () => {
    const item = (await create({ name: 'Mine', pricePaise: 100_000, buyBy: monthOffset(0) })).body.data;
    const id = item.id;
    expect((await request(app).patch(`${base}/${id}`).set(other.auth).send({ name: 'x' })).status).toBe(404);
    expect((await request(app).put(`${base}/${id}/set-aside`).set(other.auth).send({ amountPaise: 100 })).status).toBe(404);
    expect((await request(app).post(`${base}/${id}/bought`).set(other.auth).send({ paidPaise: 100 })).status).toBe(404);
    expect((await request(app).delete(`${base}/${id}`).set(other.auth)).status).toBe(404);
    expect((await list(other)).body.data.items).toHaveLength(0);
  });

  it("the demo account can't change planned buys", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    const res = await create(laptop(), demo);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_READ_ONLY');
    expect((await list(demo)).status).toBe(200);
  });

  it('exports planned buys and set-asides as CSV', async () => {
    const a = await request(app).get('/api/account/export/planned-buys').set(me.auth);
    expect(a.status).toBe(200);
    expect(a.text.replace(/^\uFEFF/, '').split(/\r?\n/)[0]).toBe('name,price_inr,buy_by,saved_inr,bought_on,paid_inr');
    const b = await request(app).get('/api/account/export/set-asides').set(me.auth);
    expect(b.status).toBe(200);
    expect(b.text.replace(/^\uFEFF/, '').split(/\r?\n/)[0]).toBe('item,month,amount_inr');
  });
});
