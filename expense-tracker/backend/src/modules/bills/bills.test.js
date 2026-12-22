import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const { addIstMonth } = (await import('node:module')).createRequire(import.meta.url)('../../lib/dates.js');

describe('bills (F18 "You pay")', () => {
  let app;
  let me;
  let other;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'bills@example.com');
    other = await signup(request, app, 'bills-other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const createBill = (body, who = me) => request(app).post('/api/bills').set(who.auth).send(body);

  it('creates a monthly bill in the Bills category by default', async () => {
    const res = await createBill({ title: 'Rent', amountPaise: 1800000, dueDate: '2026-12-05T04:30:00Z' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: 'Rent', repeat: 'MONTHLY', settled: false, paidRecently: false });
    expect(res.body.data.category.name).toBe('Bills');
  });

  it('rejects a bill without an amount or with a bad date', async () => {
    expect((await createBill({ title: 'Rent', dueDate: '2026-12-05' })).status).toBe(400);
    expect((await createBill({ title: 'Rent', amountPaise: 100, dueDate: 'soon' })).status).toBe(400);
    expect((await createBill({ title: '', amountPaise: 100, dueDate: '2026-12-05' })).status).toBe(400);
  });

  it('paying a monthly bill records the expense and rolls the due date one month', async () => {
    const bill = (await createBill({ title: 'Internet', amountPaise: 99900, dueDate: '2026-01-31T04:30:00Z' })).body.data;
    const res = await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.paidRecently).toBe(true);
    // 31 Jan → 28 Feb (clamped), same IST time
    expect(res.body.data.dueDate).toBe(addIstMonth(new Date('2026-01-31T04:30:00Z')).toISOString());
    expect(res.body.data.dueDate).toBe('2026-02-28T04:30:00.000Z');

    const expense = await prisma.transaction.findUnique({ where: { id: res.body.data.lastTransactionId } });
    expect(expense).toMatchObject({ type: 'EXPENSE', amountPaise: 99900, title: 'Internet', userId: me.user.id });
  });

  it('a one-off bill can only be paid once; undo deletes the expense and restores it', async () => {
    const bill = (await createBill({ title: 'Insurance', amountPaise: 500000, dueDate: '2026-12-20T04:30:00Z', repeat: 'NONE' }))
      .body.data;
    const paid = await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth);
    expect(paid.body.data).toMatchObject({ settled: true, dueDate: bill.dueDate });
    expect((await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth)).status).toBe(409);

    const expenseId = paid.body.data.lastTransactionId;
    const undone = await request(app).post(`/api/bills/${bill.id}/unpay`).set(me.auth);
    expect(undone.status).toBe(200);
    expect(undone.body.data).toMatchObject({ settled: false, lastTransactionId: null, dueDate: bill.dueDate });
    expect(await prisma.transaction.findUnique({ where: { id: expenseId } })).toBeNull();
    expect((await request(app).post(`/api/bills/${bill.id}/unpay`).set(me.auth)).status).toBe(409);
  });

  it('lists unpaid bills first, soonest due on top', async () => {
    const res = await request(app).get('/api/bills').set(me.auth);
    expect(res.status).toBe(200);
    const unsettled = res.body.data.filter((b) => !b.settled).map((b) => b.dueDate);
    expect(unsettled).toEqual([...unsettled].sort());
  });

  it("another user's bill is 404 everywhere, and they can't use my category", async () => {
    const bill = (await createBill({ title: 'Gym', amountPaise: 150000, dueDate: '2026-12-10T04:30:00Z' })).body.data;
    for (const [method, path] of [
      ['patch', `/api/bills/${bill.id}`],
      ['delete', `/api/bills/${bill.id}`],
      ['post', `/api/bills/${bill.id}/pay`],
      ['post', `/api/bills/${bill.id}/unpay`],
    ]) {
      const res = await request(app)[method](path).set(other.auth).send({ title: 'Mine now' });
      expect(res.status).toBe(404);
    }
    expect((await request(app).get('/api/bills').set(other.auth)).body.data).toEqual([]);
    const sneaky = await createBill(
      { title: 'X', amountPaise: 100, dueDate: '2026-12-10T04:30:00Z', categoryId: me.categories.Food.id },
      other,
    );
    expect(sneaky.status).toBe(404);
  });

  it('deleting a bill keeps money already paid', async () => {
    const bill = (await createBill({ title: 'Phone', amountPaise: 29900, dueDate: '2026-12-09T04:30:00Z' })).body.data;
    const paid = await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth);
    expect((await request(app).delete(`/api/bills/${bill.id}`).set(me.auth)).status).toBe(204);
    expect(await prisma.transaction.findUnique({ where: { id: paid.body.data.lastTransactionId } })).not.toBeNull();
  });

  describe('subscriptions (F33)', () => {
    const patch = (id, body) => request(app).patch(`/api/bills/${id}`).set(me.auth).send(body);
    const sub = async (body = {}) =>
      (await createBill({ title: 'Music', amountPaise: 11900, dueDate: '2027-01-02T06:30:00Z', subscription: true, ...body })).body.data;

    it('a plain bill is not a subscription, and one can be added as running', async () => {
      expect((await createBill({ title: 'Water', amountPaise: 100, dueDate: '2027-01-02T06:30:00Z' })).body.data.subscription).toBe(false);
      expect(await sub()).toMatchObject({ subscription: true, repeat: 'MONTHLY', stoppedAt: null });
    });

    it('paying a yearly bill rolls it one year, 29 Feb to 28 Feb', async () => {
      const bill = await sub({ title: 'Domain', repeat: 'YEARLY', dueDate: '2028-02-29T06:30:00Z' });
      const paid = await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth);
      expect(paid.body.data).toMatchObject({ settled: false, dueDate: '2029-02-28T06:30:00.000Z' });
    });

    it('must repeat, and only a subscription can be stopped', async () => {
      const once = await createBill({ title: 'X', amountPaise: 100, dueDate: '2027-01-02', repeat: 'NONE', subscription: true });
      expect(once.status).toBe(400);
      expect((await patch((await sub()).id, { repeat: 'NONE' })).status).toBe(400);
      const bill = (await createBill({ title: 'Rent', amountPaise: 100, dueDate: '2027-01-02' })).body.data;
      expect((await patch(bill.id, { stopped: true })).status).toBe(400);
    });

    it('a stopped one keeps its row but cannot be paid', async () => {
      const bill = await sub();
      const off = await patch(bill.id, { stopped: true });
      expect(off.status).toBe(200);
      expect(off.body.data.stoppedAt).not.toBeNull();
      const pay = await request(app).post(`/api/bills/${bill.id}/pay`).set(me.auth);
      expect(pay.status).toBe(409);
      expect(pay.body.error.code).toBe('BILL_STOPPED');
    });

    it('starting again skips the renewals missed while it was off', async () => {
      const old = await sub({ dueDate: '2026-01-15T06:30:00Z' });
      await patch(old.id, { stopped: true });
      const on = (await patch(old.id, { stopped: false })).body.data;
      expect(on.stoppedAt).toBeNull();
      const wait = new Date(on.dueDate) - Date.now();
      expect(wait).toBeGreaterThan(-86400000);
      expect(wait).toBeLessThan(32 * 86400000);
      expect(on.dueDate).toMatch(/-15T06:30:00.000Z$/);
    });

    it('starting one that was never stopped leaves a late renewal alone', async () => {
      const late = await sub({ dueDate: '2026-01-15T06:30:00Z' });
      expect((await patch(late.id, { stopped: false })).body.data.dueDate).toBe('2026-01-15T06:30:00.000Z');
    });

    it("another user can't stop mine", async () => {
      const bill = await sub();
      expect((await request(app).patch(`/api/bills/${bill.id}`).set(other.auth).send({ stopped: true })).status).toBe(404);
    });
  });
});
