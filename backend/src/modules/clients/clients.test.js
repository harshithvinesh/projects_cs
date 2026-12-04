import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('clients and consultations', () => {
  let app;
  let me;
  let other;
  let ravi;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'consultant@example.com');
    other = await signup(request, app, 'other@example.com');
    // 0% TDS, so these tests see income equal to the full fee (TDS has its own suite below).
    const res = await request(app).post('/api/clients').set(me.auth).send({ name: 'Ravi', tdsRateBp: 0 });
    expect(res.status).toBe(201);
    ravi = res.body.data;
  });
  afterAll(() => prisma.$disconnect());

  const incomeFor = (consultationId) =>
    prisma.transaction.findFirst({ where: { fingerprint: `consultation:${consultationId}` } });

  it('rejects a duplicate client name for the same user, but not across users', async () => {
    expect((await request(app).post('/api/clients').set(me.auth).send({ name: 'Ravi' })).status).toBe(409);
    expect((await request(app).post('/api/clients').set(other.auth).send({ name: 'Ravi' })).status).toBe(201);
  });

  it('a PAID consultation creates a matching Consulting income transaction', async () => {
    const res = await request(app)
      .post('/api/consultations')
      .set(me.auth)
      .send({ clientId: ravi.id, date: '2026-11-10T06:00:00Z', feePaise: 300000, status: 'PAID' });
    expect(res.status).toBe(201);
    expect(res.body.data.client.name).toBe('Ravi');

    const income = await incomeFor(res.body.data.id);
    expect(income).toMatchObject({ type: 'INCOME', amountPaise: 300000, title: 'Consultation – Ravi' });
    expect(income.categoryId).toBe(me.categories.Consulting.id);
    expect(res.body.data.transactionId).toBe(income.id);
  });

  it('keeps the income in step: fee change updates it, UNPAID removes it, PAID brings it back', async () => {
    const created = await request(app)
      .post('/api/consultations')
      .set(me.auth)
      .send({ clientId: ravi.id, date: '2026-11-12T06:00:00Z', feePaise: 200000 });
    const id = created.body.data.id;
    expect(await incomeFor(id)).toBeNull(); // UNPAID by default

    await request(app).patch(`/api/consultations/${id}`).set(me.auth).send({ status: 'PAID' });
    expect((await incomeFor(id)).amountPaise).toBe(200000);

    await request(app).patch(`/api/consultations/${id}`).set(me.auth).send({ feePaise: 250000 });
    expect((await incomeFor(id)).amountPaise).toBe(250000);

    const unpaid = await request(app).patch(`/api/consultations/${id}`).set(me.auth).send({ status: 'UNPAID' });
    expect(unpaid.body.data.transactionId).toBeNull();
    expect(await incomeFor(id)).toBeNull();

    await request(app).patch(`/api/consultations/${id}`).set(me.auth).send({ status: 'PAID' });
    expect(await incomeFor(id)).not.toBeNull();

    expect((await request(app).delete(`/api/consultations/${id}`).set(me.auth)).status).toBe(204);
    expect(await incomeFor(id)).toBeNull();
  });

  it('deleting the income transaction marks the consultation unpaid again', async () => {
    const created = await request(app)
      .post('/api/consultations')
      .set(me.auth)
      .send({ clientId: ravi.id, date: '2026-11-14T06:00:00Z', feePaise: 100000, status: 'PAID' });
    const { id, transactionId } = created.body.data;

    await request(app).delete(`/api/transactions/${transactionId}`).set(me.auth);
    const after = await prisma.consultation.findUnique({ where: { id } });
    expect(after).toMatchObject({ status: 'UNPAID', transactionId: null });
  });

  it("can't book a consultation for someone else's client, or touch their consultations", async () => {
    const res = await request(app)
      .post('/api/consultations')
      .set(other.auth)
      .send({ clientId: ravi.id, date: '2026-11-15', feePaise: 1000 });
    expect(res.status).toBe(404);

    const mine = await request(app).get('/api/consultations').set(me.auth);
    const someId = mine.body.data[0].id;
    expect((await request(app).patch(`/api/consultations/${someId}`).set(other.auth).send({ feePaise: 1 })).status).toBe(404);
    expect((await request(app).get('/api/consultations').set(other.auth)).body.data).toHaveLength(0);
  });

  it('lists clients with their consultation count', async () => {
    const res = await request(app).get('/api/clients').set(me.auth);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]._count.consultations).toBe(2);
  });
});

describe('TDS on income (F13)', () => {
  let app;
  let me;
  let other;
  let acme;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'tds@example.com');
    other = await signup(request, app, 'tds-other@example.com');
    acme = (await request(app).post('/api/clients').set(me.auth).send({ name: 'Acme Pvt Ltd' })).body.data;
  });
  afterAll(() => prisma.$disconnect());

  const incomeFor = (id) => prisma.transaction.findFirst({ where: { fingerprint: `consultation:${id}` } });
  const session = (body, auth = me.auth) =>
    request(app).post('/api/consultations').set(auth).send({ clientId: acme.id, date: '2026-11-20T06:00:00Z', ...body });

  it('a new client defaults to 10%', () => {
    expect(acme.tdsRateBp).toBe(1000);
  });

  it('rejects a rate outside 0–50%', async () => {
    expect((await request(app).patch(`/api/clients/${acme.id}`).set(me.auth).send({ tdsRateBp: 5001 })).status).toBe(400);
    expect((await request(app).patch(`/api/clients/${acme.id}`).set(me.auth).send({ tdsRateBp: -1 })).status).toBe(400);
  });

  it('fills TDS from the client rate and records what you received as income', async () => {
    const res = await session({ feePaise: 300000, status: 'PAID' });
    expect(res.status).toBe(201);
    expect(res.body.data.tdsPaise).toBe(30000);
    expect((await incomeFor(res.body.data.id)).amountPaise).toBe(270000);
  });

  it('rounds an odd fee to whole paise, and TDS + received equals the fee', async () => {
    const res = await session({ feePaise: 255555, status: 'PAID' });
    expect(res.body.data.tdsPaise).toBe(25556);
    expect((await incomeFor(res.body.data.id)).amountPaise).toBe(229999);
  });

  it('uses TDS you give instead of the rate', async () => {
    const res = await session({ feePaise: 300000, tdsPaise: 12345 });
    expect(res.body.data.tdsPaise).toBe(12345);
  });

  it('rejects TDS above the fee, on create and when a fee is lowered', async () => {
    expect((await session({ feePaise: 1000, tdsPaise: 1001 })).status).toBe(400);
    const created = await session({ feePaise: 300000 }); // TDS 30000
    const lowered = await request(app).patch(`/api/consultations/${created.body.data.id}`).set(me.auth).send({ feePaise: 20000 });
    expect(lowered.status).toBe(400);
    expect(lowered.body.error.code).toBe('TDS_TOO_HIGH');
  });

  it('editing TDS updates the income', async () => {
    const created = await session({ feePaise: 300000, status: 'PAID' });
    await request(app).patch(`/api/consultations/${created.body.data.id}`).set(me.auth).send({ tdsPaise: 0 });
    expect((await incomeFor(created.body.data.id)).amountPaise).toBe(300000);
  });

  it("changing a client's rate leaves existing sessions alone", async () => {
    const created = await session({ feePaise: 300000 }); // UNPAID, TDS 30000
    await request(app).patch(`/api/clients/${acme.id}`).set(me.auth).send({ tdsRateBp: 0 });
    await request(app).patch(`/api/consultations/${created.body.data.id}`).set(me.auth).send({ status: 'PAID' });
    expect((await incomeFor(created.body.data.id)).amountPaise).toBe(270000);
    await request(app).patch(`/api/clients/${acme.id}`).set(me.auth).send({ tdsRateBp: 1000 });
  });

  it('a 0% client gets TDS 0 and income of the full fee', async () => {
    const solo = (await request(app).post('/api/clients').set(me.auth).send({ name: 'Priya', tdsRateBp: 0 })).body.data;
    const res = await request(app)
      .post('/api/consultations')
      .set(me.auth)
      .send({ clientId: solo.id, date: '2026-11-21T06:00:00Z', feePaise: 100000, status: 'PAID' });
    expect(res.body.data.tdsPaise).toBe(0);
    expect((await incomeFor(res.body.data.id)).amountPaise).toBe(100000);
  });

  it("another user can't change TDS or the rate", async () => {
    const created = await session({ feePaise: 300000 });
    expect((await request(app).patch(`/api/consultations/${created.body.data.id}`).set(other.auth).send({ tdsPaise: 0 })).status).toBe(404);
    expect((await request(app).patch(`/api/clients/${acme.id}`).set(other.auth).send({ tdsRateBp: 0 })).status).toBe(404);
  });
});
