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
    const res = await request(app).post('/api/clients').set(me.auth).send({ name: 'Ravi' });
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
