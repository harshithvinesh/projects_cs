import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

const { createInvoice } = createRequire(import.meta.url)('./invoices.service.js');

describe('invoices (F20)', () => {
  let app;
  let me;
  let other;
  let client;

  const send = (method, path, body, who = me) => request(app)[method](`/api${path}`).set(who.auth).send(body);
  const addClient = async (name, who = me) => (await send('post', '/clients', { name }, who)).body.data;
  const addSession = async (feePaise = 300_000, extra = {}, who = me) =>
    (await send('post', '/consultations', { clientId: client.id, date: '2026-12-04T10:00:00Z', feePaise, ...extra }, who)).body.data;
  const make = (sessions, extra = {}, who = me) =>
    send('post', '/invoices', { clientId: client.id, sessionIds: sessions.map((s) => s.id), dueDays: 7, mood: 'WINTER', ...extra }, who);
  const session = (id) => prisma.consultation.findUnique({ where: { id } });
  const setUpi = (upiId, who = me) => send('patch', '/auth/profile', { upiId }, who);

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'inv@example.com');
    other = await signup(request, app, 'inv-other@example.com');
    client = await addClient('Meera S.');
  });
  afterAll(() => prisma.$disconnect());

  it('needs a UPI ID, saved once on the profile', async () => {
    const s = await addSession();
    const refused = await make([s]);
    expect(refused.status).toBe(400);
    expect(refused.body.error.code).toBe('NO_UPI');
    for (const bad of ['demo', 'demo@', '@bank', 'de mo@bank', 'demo@bank&am=1']) expect((await setUpi(bad)).status).toBe(400);
    const saved = await setUpi(' demo@example ');
    expect(saved.status).toBe(200);
    expect(saved.body.data.user.upiId).toBe('demo@example');
  });

  it('bills the fee less TDS and links the sessions', async () => {
    const a = await addSession(300_000, { date: '2026-12-11T10:00:00Z' });
    const b = await addSession(450_000);
    const res = await make([a, b]);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'SENT', clientName: 'Meera S.', upiId: 'demo@example', mood: 'WINTER',
      feePaise: 750_000, tdsPaise: 75_000, payPaise: 675_000, paidAt: null,
    });
    expect(res.body.data.number).toMatch(/^\d{4}-\d{2}\/\d{3,}$/);
    expect(res.body.data.lines.map((l) => l.feePaise)).toEqual([450_000, 300_000]); // oldest first
    expect(new Date(res.body.data.dueAt) - new Date(res.body.data.issuedAt)).toBe(7 * 86_400_000);
    expect((await session(a.id)).invoiceId).toBe(res.body.data.id);
    const list = await send('get', `/invoices?clientId=${client.id}`);
    expect(list.body.data.map((i) => i.id)).toContain(res.body.data.id);
  });

  it('rejects bad input', async () => {
    const s = await addSession();
    expect((await make([])).status).toBe(400);
    expect((await make([s, s])).status).toBe(400);
    expect((await make(Array.from({ length: 21 }, () => ({ id: crypto.randomUUID() })))).status).toBe(400);
    expect((await make([s], { dueDays: 8 })).status).toBe(400);
    expect((await make([s], { mood: 'PINK' })).status).toBe(400);
  });

  it('only takes unpaid sessions of that client that are not on another invoice', async () => {
    const paid = await addSession(300_000, { status: 'PAID' });
    const used = await addSession();
    expect((await make([used])).status).toBe(201);
    const elsewhere = await addSession(300_000, { clientId: (await addClient('Someone else')).id });
    for (const s of [paid, used, elsewhere]) {
      const res = await make([s]);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SESSION_NOT_BILLABLE');
    }
  });

  it('refuses an invoice with nothing left to pay after TDS', async () => {
    const res = await make([await addSession(300_000, { tdsPaise: 300_000 })]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOTHING_TO_PAY');
  });

  it('counts numbers up per financial year in India time, even when two are made at once', async () => {
    const who = await signup(request, app, 'inv-numbers@example.com');
    await setUpi('numbers@example', who);
    const c = await addClient('Count', who);
    const s = [];
    for (let i = 0; i < 5; i += 1) s.push(await addSession(100_000, { clientId: c.id }, who));
    const at = (i, now) => createInvoice(who.user.id, { clientId: c.id, sessionIds: [s[i].id], dueDays: 7, mood: 'CLASSIC' }, new Date(now));
    const both = await Promise.all([at(0, '2027-03-31T18:29:59Z'), at(1, '2027-03-31T18:29:59Z')]);
    expect(both.map((i) => i.number).sort()).toEqual(['2026-27/001', '2026-27/002']);
    expect((await at(2, '2027-03-31T18:30:00Z')).number).toBe('2027-28/001'); // midnight, 1 April in India
    const same = await Promise.allSettled([at(3, '2027-05-01T00:00:00Z'), at(3, '2027-05-01T00:00:00Z')]);
    expect(same.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('marks every session paid with its income, and undoes it', async () => {
    const s = [await addSession(300_000), await addSession(450_000)];
    const { id } = (await make(s)).body.data;
    const paid = await send('post', `/invoices/${id}/paid`);
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('PAID');
    expect(paid.body.data.paidAt).toBeTruthy();
    const income = await prisma.transaction.findMany({ where: { fingerprint: { in: s.map((x) => `consultation:${x.id}`) } } });
    expect(income.map((t) => t.amountPaise).sort()).toEqual([270_000, 405_000]);
    expect((await send('post', `/invoices/${id}/paid`)).status).toBe(200); // twice changes nothing
    expect(await prisma.transaction.count({ where: { fingerprint: { in: s.map((x) => `consultation:${x.id}`) } } })).toBe(2);
    expect((await send('post', `/invoices/${id}/cancel`)).status).toBe(409);
    const undone = await send('delete', `/invoices/${id}/paid`);
    expect(undone.body.data.status).toBe('SENT');
    expect((await session(s[0].id)).status).toBe('UNPAID');
    expect(await prisma.transaction.count({ where: { fingerprint: { in: s.map((x) => `consultation:${x.id}`) } } })).toBe(0);
  });

  it('is paid once its sessions are marked paid one by one', async () => {
    const s = [await addSession(), await addSession()];
    const { id } = (await make(s)).body.data;
    const status = async () => (await send('get', `/invoices?clientId=${client.id}`)).body.data.find((i) => i.id === id).status;
    await send('patch', `/consultations/${s[0].id}`, { status: 'PAID' });
    expect(await status()).toBe('SENT');
    await send('patch', `/consultations/${s[1].id}`, { status: 'PAID' });
    expect(await status()).toBe('PAID');
  });

  it('cancelling frees the sessions, keeps the page and never reuses the number', async () => {
    const s = await addSession();
    const first = (await make([s])).body.data;
    const cancelled = await send('post', `/invoices/${first.id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data).toMatchObject({ status: 'CANCELLED', number: first.number, payPaise: first.payPaise });
    expect((await send('post', `/invoices/${first.id}/paid`)).status).toBe(409);
    const second = await make([s]);
    expect(second.status).toBe(201);
    expect(second.body.data.number).not.toBe(first.number);
  });

  it('locks what a sent invoice says, and does not change with the client or profile', async () => {
    const s = await addSession();
    const inv = (await make([s])).body.data;
    for (const body of [{ feePaise: 1000 }, { tdsPaise: 0 }, { date: '2026-12-01T10:00:00Z' }, { status: 'CANCELLED' }]) {
      const res = await send('patch', `/consultations/${s.id}`, body);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ON_INVOICE');
    }
    expect((await send('patch', `/consultations/${s.id}`, { note: 'went well' })).status).toBe(200);
    expect((await send('delete', `/consultations/${s.id}`)).status).toBe(409);
    expect((await send('delete', `/clients/${client.id}`)).status).toBe(409);
    await send('patch', `/clients/${client.id}`, { name: 'Meera Renamed' });
    await setUpi('new@example');
    const after = (await send('get', `/invoices?clientId=${client.id}`)).body.data.find((i) => i.id === inv.id);
    expect(after).toMatchObject({ clientName: 'Meera S.', upiId: 'demo@example' });
  });

  it('keeps invoices private to their owner', async () => {
    const s = await addSession();
    const { id } = (await make([s])).body.data;
    await setUpi('other@example', other);
    expect((await send('post', `/invoices/${id}/paid`, {}, other)).status).toBe(404);
    expect((await send('delete', `/invoices/${id}/paid`, {}, other)).status).toBe(404);
    expect((await send('post', `/invoices/${id}/cancel`, {}, other)).status).toBe(404);
    expect((await make([s], {}, other)).status).toBe(404); // someone else's client
    const theirs = await addClient('Theirs', other);
    expect((await make([s], { clientId: theirs.id }, other)).status).toBe(409); // someone else's session
    expect((await send('get', '/invoices', undefined, other)).body.data).toEqual([]);
    expect((await request(app).get('/api/invoices')).status).toBe(401);
  });

  it('exports invoices as CSV', async () => {
    const res = await request(app).get('/api/account/export/invoices').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.text).toContain('number,client,issued_ist,due_ist,status,fee_inr,tds_inr,to_pay_inr,to_pay_paise,sessions');
    expect(res.text).toContain('Meera S.');
  });

  it('goes with the account when it is deleted', async () => {
    await prisma.user.delete({ where: { id: me.user.id } });
    expect(await prisma.invoice.count({ where: { userId: me.user.id } })).toBe(0);
  });
});
