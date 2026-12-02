import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb } from './helpers.js';

async function tokenFor(app, email) {
  await request(app).post('/api/auth/register').send({ email, password: 'password-123' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password-123' });
  return res.body.data.token;
}

describe('expenses: validation and user isolation', () => {
  let app;
  let alice;
  let bob;
  let aliceExpenseId;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    alice = await tokenFor(app, 'alice@example.com');
    bob = await tokenFor(app, 'bob@example.com');

    const created = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${alice}`)
      .send({ title: 'Groceries', amount: 450.5, category: 'Food' });
    expect(created.status).toBe(201);
    aliceExpenseId = created.body.expense.id;
  });
  afterAll(() => prisma.$disconnect());

  it("lists only the caller's own expenses", async () => {
    const res = await request(app).get('/api/expenses').set('Authorization', `Bearer ${bob}`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain(aliceExpenseId);
  });

  it("can't update or delete another user's expense", async () => {
    const update = await request(app)
      .put(`/api/expenses/${aliceExpenseId}`)
      .set('Authorization', `Bearer ${bob}`)
      .send({ amount: 1 });
    expect(update.status).toBe(404);

    const del = await request(app)
      .delete(`/api/expenses/${aliceExpenseId}`)
      .set('Authorization', `Bearer ${bob}`);
    expect(del.status).toBe(404);

    const stillThere = await prisma.expense.findUnique({ where: { id: aliceExpenseId } });
    expect(stillThere.amount).toBe(450.5);
  });

  it('rejects negative amounts, missing titles and malformed ids', async () => {
    const bad = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${alice}`)
      .send({ title: '', amount: -5 });
    expect(bad.status).toBe(400);

    const badId = await request(app)
      .delete('/api/expenses/not-a-uuid')
      .set('Authorization', `Bearer ${alice}`);
    expect(badId.status).toBe(400);
  });

  it('requires login', async () => {
    const res = await request(app).get('/api/expenses');
    expect(res.status).toBe(401);
  });
});
