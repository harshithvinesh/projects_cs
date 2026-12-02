import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('transactions', () => {
  let app;
  let alice;
  let bob;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    alice = await signup(request, app, 'alice@example.com');
    bob = await signup(request, app, 'bob@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const post = (who, body) => request(app).post('/api/transactions').set(who.auth).send(body);

  it('creates an expense with purchase items', async () => {
    const res = await post(alice, {
      type: 'EXPENSE',
      amountPaise: 155000,
      date: '2026-11-18T10:00:00Z',
      title: 'Decathlon',
      categoryId: alice.categories.Shopping.id,
      method: 'UPI',
      items: [
        { name: 'Cricket bat', unitPricePaise: 120000 },
        { name: 'Batting gloves', quantity: 1, unitPricePaise: 35000 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.category.name).toBe('Shopping');
    expect(res.body.data.source).toBe('MANUAL');
  });

  it('allows two identical manual entries (e.g. two chai on the same day)', async () => {
    const chai = { type: 'EXPENSE', amountPaise: 2000, date: '2026-11-19T04:00:00Z', title: 'Chai' };
    expect((await post(alice, chai)).status).toBe(201);
    expect((await post(alice, chai)).status).toBe(201);
  });

  it('rejects amounts that are not whole positive paise', async () => {
    const base = { type: 'EXPENSE', date: '2026-11-19', title: 'x' };
    expect((await post(alice, { ...base, amountPaise: 12.5 })).status).toBe(400);
    expect((await post(alice, { ...base, amountPaise: -100 })).status).toBe(400);
  });

  it("rejects another user's category", async () => {
    const res = await post(alice, {
      type: 'EXPENSE',
      amountPaise: 100,
      date: '2026-11-19',
      title: 'sneaky',
      categoryId: bob.categories.Food.id,
    });
    expect(res.status).toBe(400);
  });

  it('lists newest first with filters, search and cursor pagination', async () => {
    const page1 = await request(app).get('/api/transactions?limit=2').set(alice.auth);
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/transactions?limit=2&cursor=${page1.body.meta.nextCursor}`)
      .set(alice.auth);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.meta.nextCursor).toBeNull();

    const dates = [...page1.body.data, ...page2.body.data].map((t) => t.date);
    expect([...dates].sort().reverse()).toEqual(dates);

    const search = await request(app).get('/api/transactions?q=decath').set(alice.auth);
    expect(search.body.data.map((t) => t.title)).toEqual(['Decathlon']);

    const byCategory = await request(app)
      .get(`/api/transactions?categoryId=${alice.categories.Shopping.id}`)
      .set(alice.auth);
    expect(byCategory.body.data).toHaveLength(1);
  });

  it("never shows, edits or deletes another user's transaction", async () => {
    const mine = await post(alice, { type: 'EXPENSE', amountPaise: 999, date: '2026-11-20', title: 'Private' });
    const id = mine.body.data.id;

    expect((await request(app).get(`/api/transactions/${id}`).set(bob.auth)).status).toBe(404);
    expect((await request(app).patch(`/api/transactions/${id}`).set(bob.auth).send({ title: 'hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/transactions/${id}`).set(bob.auth)).status).toBe(404);
    expect((await request(app).get('/api/transactions').set(bob.auth)).body.data).toHaveLength(0);

    const after = await request(app).get(`/api/transactions/${id}`).set(alice.auth);
    expect(after.body.data.title).toBe('Private');
  });

  it('updates and deletes (items go with it)', async () => {
    const created = await post(alice, {
      type: 'EXPENSE',
      amountPaise: 5000,
      date: '2026-11-21',
      title: 'Snacks',
      items: [{ name: 'Chips', unitPricePaise: 5000 }],
    });
    const id = created.body.data.id;

    const patched = await request(app).patch(`/api/transactions/${id}`).set(alice.auth).send({ amountPaise: 6000 });
    expect(patched.body.data.amountPaise).toBe(6000);

    expect((await request(app).delete(`/api/transactions/${id}`).set(alice.auth)).status).toBe(204);
    expect(await prisma.purchaseItem.count({ where: { transactionId: id } })).toBe(0);
  });
});
