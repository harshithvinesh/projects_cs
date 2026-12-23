import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('loans and EMIs (F32)', () => {
  let app;
  let me;
  let other;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'loans@example.com');
    other = await signup(request, app, 'loans-other@example.com');
  });
  afterAll(() => prisma.$disconnect());

  const LAPTOP = { name: 'Laptop', kind: 'LAPTOP', amountPaise: 6000000, rateBp: 1400, months: 12, paid: 4, dueDate: '2027-01-05T06:30:00Z' };
  const create = (body, who = me) => request(app).post('/api/loans').set(who.auth).send(body);
  const call = (method, path, who = me) => request(app)[method](`/api${path}`).set(who.auth);
  const loanNow = async (id) => (await call('get', '/loans')).body.data.find((l) => l.id === id);
  const billNow = async (id) => (await call('get', '/bills')).body.data.find((b) => b.id === id);

  it('adds a loan and its monthly EMI bill, without inventing past expenses', async () => {
    const res = await create(LAPTOP);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Laptop', kind: 'LAPTOP', months: 12, paid: 4, emiPaise: 538700 });
    expect(await billNow(res.body.data.bill.id)).toMatchObject({
      title: 'Laptop EMI', amountPaise: 538700, repeat: 'MONTHLY', settled: false, dueDate: '2027-01-05T06:30:00.000Z', category: { name: 'Bills' },
    });
    expect(await prisma.transaction.count({ where: { userId: me.user.id } })).toBe(0);
  });

  it('paying the bill moves the loan on, and undo moves both back', async () => {
    const loan = (await create({ ...LAPTOP, name: 'Second laptop' })).body.data;
    expect((await call('post', `/bills/${loan.bill.id}/pay`)).status).toBe(200);
    expect(await loanNow(loan.id)).toMatchObject({ paid: 5, bill: { dueDate: '2027-02-05T06:30:00.000Z', paidRecently: true } });
    expect((await call('post', `/bills/${loan.bill.id}/unpay`)).status).toBe(200);
    expect(await loanNow(loan.id)).toMatchObject({ paid: 4, bill: { dueDate: '2027-01-05T06:30:00.000Z', paidRecently: false } });
  });

  it('the last EMI settles the loan, stays settled, and can be undone', async () => {
    const loan = (await create({ ...LAPTOP, name: 'Nearly done', paid: 10 })).body.data;
    const { id } = loan.bill;
    expect((await call('post', `/bills/${id}/pay`)).body.data).toMatchObject({ amountPaise: 538991, settled: false });
    const last = (await call('post', `/bills/${id}/pay`)).body.data;
    expect(last.settled).toBe(true);
    expect(await loanNow(loan.id)).toMatchObject({ paid: 12, bill: { settled: true } });
    expect((await call('post', `/bills/${id}/pay`)).body.error.code).toBe('ALREADY_PAID');
    expect((await prisma.transaction.findUnique({ where: { id: last.lastTransactionId } })).amountPaise).toBe(538991);

    expect((await call('post', `/bills/${id}/unpay`)).body.data).toMatchObject({ settled: false, repeat: 'MONTHLY', amountPaise: 538991 });
    expect((await loanNow(loan.id)).paid).toBe(11);

    // Deleting the last expense by hand doesn't bring a finished loan back as a bill.
    const again = (await call('post', `/bills/${id}/pay`)).body.data;
    expect((await call('delete', `/transactions/${again.lastTransactionId}`)).status).toBe(204);
    expect((await billNow(id)).settled).toBe(true);
  });

  it("takes the bank's own EMI when it is close, and the loan can end sooner", async () => {
    const res = await create({ ...LAPTOP, paid: 0, months: 36, emiPaise: 215000 }); // the sum gives 2,050.66 → 2,051
    expect(res.body.data).toMatchObject({ emiPaise: 215000, months: 34 });
  });

  it('rejects numbers that make no loan', async () => {
    const bad = [
      [{ name: ' ' }, 'name'],
      [{ kind: 'BOAT' }, 'kind'],
      [{ amountPaise: 99999 }, 'amountPaise'],
      [{ amountPaise: 2000000001 }, 'amountPaise'],
      [{ rateBp: 5001 }, 'rateBp'],
      [{ months: 361 }, 'months'],
      [{ months: 0 }, 'months'],
      [{ paid: 12 }, 'paid'],
      [{ emiPaise: 700000 }, 'emiPaise'],
      [{ amountPaise: 101000, rateBp: 5000, months: 360 }, 'months'], // the EMI rounds down below the interest
      [{ dueDate: 'soon' }, 'dueDate'],
    ];
    for (const [change, field] of bad) {
      const res = await create({ ...LAPTOP, ...change });
      expect(res.status, field).toBe(400);
      expect(res.body.error.details[0].field.replace('body.', ''), field).toBe(field);
    }
  });

  it("a loan's bill can't be edited or deleted by itself", async () => {
    const loan = (await create({ ...LAPTOP, name: 'Locked' })).body.data;
    const patched = await call('patch', `/bills/${loan.bill.id}`).send({ amountPaise: 100 });
    expect(patched.status).toBe(409);
    expect(patched.body.error.code).toBe('LOAN_BILL');
    expect((await call('delete', `/bills/${loan.bill.id}`)).status).toBe(409);
    expect(await loanNow(loan.id)).toBeTruthy();
  });

  it('deleting a loan takes its bill away and keeps the money already paid', async () => {
    const loan = (await create({ ...LAPTOP, name: 'Sold' })).body.data;
    const paid = (await call('post', `/bills/${loan.bill.id}/pay`)).body.data;
    expect((await call('delete', `/loans/${loan.id}`)).status).toBe(204);
    expect(await loanNow(loan.id)).toBeUndefined();
    expect(await billNow(loan.bill.id)).toBeUndefined();
    expect(await prisma.transaction.findUnique({ where: { id: paid.lastTransactionId } })).toBeTruthy();
  });

  it("another user's loan is 404, and lists stay apart", async () => {
    const loan = (await create({ ...LAPTOP, name: 'Mine' })).body.data;
    expect((await call('delete', `/loans/${loan.id}`, other)).status).toBe(404);
    expect((await call('post', `/bills/${loan.bill.id}/pay`, other)).status).toBe(404);
    expect((await call('get', '/loans', other)).body.data).toEqual([]);
    expect((await request(app).get('/api/loans')).status).toBe(401);
  });

  it('exports loans as CSV', async () => {
    const text = (await call('get', '/account/export/loans')).text.replace(/^\uFEFF/, '');
    expect(text.split('\r\n')[0]).toBe('name,kind,amount_inr,rate_pct,emi_inr,emis,emis_paid,left_inr,next_due_ist');
    expect(text).toContain('Laptop,LAPTOP,60000.00,14.00,5387.00,12,4,40921.35,2027-01-05 12:00');
    expect(text).toContain('Nearly done,LAPTOP,60000.00,14.00,5387.00,12,12,0.00,');
  });
});
