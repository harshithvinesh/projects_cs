import { createRequire } from 'node:module';
import { describe, it, expect, beforeEach, afterEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup, testClerk } from '../../../tests/helpers.js';

const require = createRequire(import.meta.url);
const { log } = require('../../lib/logger.js');
const { anonUserId } = require('../../lib/anonId.js');

// PRD F12: export your data as CSV, delete your account.
describe('account export and deletion', () => {
  let app;
  let me;
  let other;
  let lines;

  beforeEach(async () => {
    await resetDb();
    lines = [];
    log.setSink((line) => lines.push(line));
    app = createApp();
    me = await signup(request, app, 'owner@example.com');
    other = await signup(request, app, 'other@example.com');
  });
  afterEach(() => log.resetSink());
  afterAll(() => prisma.$disconnect());

  const add = (who, path, body) => request(app).post(path).set(who.auth).send(body);
  const exportOf = (dataset, who = me) => request(app).get(`/api/account/export/${dataset}`).set(who.auth);
  const remove = (body, who = me) => request(app).delete('/api/account').set(who.auth).send(body);

  async function fillAccount(who, tag) {
    await add(who, '/api/transactions', {
      type: 'EXPENSE',
      amountPaise: 123450,
      date: '2026-12-02T08:35:00Z', // 14:05 IST
      title: `Groceries, ${tag}`,
      categoryId: who.categories.Food.id,
      items: [{ name: 'Rice', quantity: 2, unitPricePaise: 6000 }],
    });
    const client = (await add(who, '/api/clients', { name: `Client ${tag}` })).body.data;
    await add(who, '/api/consultations', { clientId: client.id, date: '2026-11-10T06:00:00Z', feePaise: 300000, status: 'PAID' });
    await add(who, '/api/bills', { title: `Rent ${tag}`, amountPaise: 1500000, dueDate: '2027-01-01T04:30:00Z' });
    await add(who, '/api/tasks', { title: `Call ${tag}` });
  }

  it('exports each dataset as a CSV download with IST dates, rupees and paise', async () => {
    await fillAccount(me, 'mine');
    const res = await exportOf('transactions');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="kym-transactions-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers['cache-control']).toBe('no-store');
    const csvLines = res.text.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(csvLines[0]).toBe('date_ist,type,title,merchant,category,side,amount_inr,amount_paise,method,account_last4,source,ref_no,note,items');
    expect(res.text).toContain('2026-12-02 14:05,EXPENSE,"Groceries, mine",,Food,personal,1234.50,123450,');
    expect(res.text).toContain('Rice x2 @ 60.00');

    for (const dataset of ['sessions', 'clients', 'bills', 'tasks', 'categories']) {
      const r = await exportOf(dataset);
      expect(r.status, dataset).toBe(200);
      expect(r.text.split('\r\n').length, dataset).toBeGreaterThan(2);
    }
    expect((await exportOf('clients')).text).toContain('Client mine,,,1,3000.00,0.00,');
    // TDS (F13): the client's default 10% took 300.00 off the 3000.00 fee.
    const sessions = (await exportOf('sessions')).text.replace(/^\uFEFF/, '').split('\r\n');
    expect(sessions[0]).toBe('date_ist,client,fee_inr,fee_paise,tds_inr,received_inr,status,note');
    expect(sessions[1]).toContain('Client mine,3000.00,300000,300.00,2700.00,PAID');
    const clients = (await exportOf('clients')).text.replace(/^\uFEFF/, '').split('\r\n');
    expect(clients[0]).toBe('name,phone,note,sessions,paid_inr,unpaid_inr,tds_rate_pct,tds_paid_inr,added_ist');
    expect(clients[1]).toContain('Client mine,,,1,3000.00,0.00,10.00,300.00,');
  });

  it("never includes another user's records", async () => {
    await fillAccount(me, 'mine');
    await fillAccount(other, 'theirs');
    for (const dataset of ['transactions', 'sessions', 'clients', 'bills', 'tasks']) {
      const text = (await exportOf(dataset)).text;
      expect(text, dataset).not.toContain('theirs');
    }
  });

  it('rejects an unknown dataset and requires login', async () => {
    expect((await exportOf('users')).status).toBe(400);
    expect((await request(app).get('/api/account/export/transactions')).status).toBe(401);
    expect((await request(app).delete('/api/account').send({ email: 'owner@example.com' })).status).toBe(401);
  });

  it('refuses to delete without the right email', async () => {
    const wrongEmail = await remove({ email: 'other@example.com' });
    expect(wrongEmail.status).toBe(400);
    expect(wrongEmail.body.error.details[0].field).toBe('email');
    expect((await remove({})).status).toBe(400);
    expect(await prisma.user.count({ where: { email: 'owner@example.com' } })).toBe(1);
  });

  it('deletes the PostgreSQL account, deletes the Clerk user, and leaves other users alone', async () => {
    await fillAccount(me, 'mine');
    await fillAccount(other, 'theirs');
    const res = await remove({ email: ' Owner@Example.com ' });
    expect(res.status).toBe(204);

    const userId = me.user.id;
    for (const model of ['transaction', 'purchaseItem', 'client', 'consultation', 'bill', 'task', 'category']) {
      expect(await prisma[model].count({ where: { userId } }), model).toBe(0);
    }
    expect(await prisma.user.count({ where: { id: userId } })).toBe(0);
    expect(testClerk.users.deletedIds()).toContain(me.clerkUserId);
    // Subsequent request with the old Clerk token would fail getUser -> 401.
    expect((await request(app).get('/api/auth/me').set(me.auth)).status).toBe(401);

    expect(await prisma.transaction.count({ where: { userId: other.user.id } })).toBeGreaterThan(0);
    expect((await exportOf('bills', other)).text).toContain('Rent theirs');
  });

  it('if Clerk delete fails, deletes the DB user, logs anonymously, and still returns 204', async () => {
    const err = new Error('Clerk upstream outage with secret owner@example.com');
    err.code = 'CLERK_503';
    testClerk.users.setFailDelete(err);

    const res = await remove({ email: 'owner@example.com' });
    expect(res.status).toBe(204);
    expect(await prisma.user.count({ where: { id: me.user.id } })).toBe(0);

    const failureLog = lines.find((l) => l.msg === 'clerk_delete_failed');
    expect(failureLog).toBeDefined();
    expect(failureLog.user).toBe(anonUserId(me.user.id));
    expect(failureLog.errCode).toBe('CLERK_503');
    const serialized = JSON.stringify(failureLog);
    expect(serialized).not.toContain('owner@example.com');
    expect(serialized).not.toContain(me.user.id);
    expect(serialized).not.toContain(me.clerkUserId);
  });

  it('confirms deletion against the synced Clerk primary email', async () => {
    testClerk.users.seed(me.clerkUserId, { email: 'updated@example.com', verified: true });
    await request(app).get('/api/auth/me').set(me.auth);

    expect((await remove({ email: 'owner@example.com' })).status).toBe(400);
    expect((await remove({ email: 'updated@example.com' })).status).toBe(204);
  });

  it("the demo account can't be deleted", async () => {
    const demo = await signup(request, app, 'demo@example.com');
    const res = await remove({ email: 'demo@example.com' }, demo);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_READ_ONLY');
    expect((await exportOf('transactions', demo)).status).toBe(200);
  });
});
