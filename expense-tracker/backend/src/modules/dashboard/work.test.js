import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

// PRD F16: business vs personal. A transaction follows its category's side unless it has its own.
describe('work and personal money', () => {
  let app;
  let me;
  let other;
  let cats;
  const range = 'from=2026-11-01T00:00:00Z&to=2026-12-01T00:00:00Z';

  const add = async (who, title, rupees, type, categoryId, extra = {}) => {
    const res = await request(app)
      .post('/api/transactions')
      .set(who.auth)
      .send({ type, title, amountPaise: rupees * 100, date: '2026-11-10T06:00:00Z', ...(categoryId && { categoryId }), ...extra });
    expect(res.status).toBe(201);
    return res.body.data;
  };
  const work = async (who, query = range) => request(app).get(`/api/dashboard/work?${query}`).set(who.auth);

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'me@example.com');
    other = await signup(request, app, 'other@example.com');
    await request(app).patch('/api/auth/preferences').set(me.auth).send({ roles: ['FREELANCER', 'SALARIED'] });
    const { body } = await request(app).get('/api/categories').set(me.auth);
    cats = Object.fromEntries(body.data.map((c) => [c.name, c]));
  });
  afterAll(() => prisma.$disconnect());

  it('gives freelancers the work categories, and students none', async () => {
    expect(cats['Software & hosting']).toMatchObject({ kind: 'EXPENSE', business: true });
    expect(cats.Equipment.business).toBe(true);
    expect(cats['Client travel'].business).toBe(true);
    expect(cats.Food.business).toBe(false);
    await request(app).patch('/api/auth/preferences').set(other.auth).send({ roles: ['STUDENT'] });
    const { body } = await request(app).get('/api/categories').set(other.auth);
    expect(body.data.map((c) => c.name)).not.toContain('Equipment');
  });

  it('works out profit from work money only, per category and side', async () => {
    await add(me, 'Session', 42000, 'INCOME', cats.Consulting.id);
    await add(me, 'A project', 1000, 'INCOME'); // no category: counts as work
    await add(me, 'Salary', 30000, 'INCOME', cats.Salary.id);
    await add(me, 'Hosting', 1800, 'EXPENSE', cats['Software & hosting'].id);
    await add(me, 'Groceries', 3200, 'EXPENSE', cats.Food.id);
    await add(me, 'Client lunch', 800, 'EXPENSE', cats.Food.id, { business: true });
    await add(me, 'Something', 500, 'EXPENSE'); // no category: personal
    await add(me, 'To savings', 9000, 'TRANSFER');
    await add(other, 'Not mine', 7000, 'EXPENSE', undefined, { business: true });

    const { status, body } = await work(me);
    expect(status).toBe(200);
    expect(body.data).toEqual({
      earnedPaise: 4_300_000,
      workPaise: 260_000,
      personalPaise: 370_000,
      profitPaise: 4_040_000,
      savedPaise: 6_670_000, // salary counts here
      items: [
        { categoryId: cats.Food.id, name: 'Food', business: false, spentPaise: 320_000 },
        { categoryId: cats['Software & hosting'].id, name: 'Software & hosting', business: true, spentPaise: 180_000 },
        { categoryId: cats.Food.id, name: 'Food', business: true, spentPaise: 80_000 },
        { categoryId: null, name: 'Uncategorized', business: false, spentPaise: 50_000 },
      ],
    });
  });

  it('moves one expense, and null puts it back with its category', async () => {
    const t = await add(me, 'Keyboard', 2000, 'EXPENSE', cats.Shopping.id);
    const patch = (business, who = me) => request(app).patch(`/api/transactions/${t.id}`).set(who.auth).send({ business });
    expect(t.business).toBeNull();
    expect((await patch(true)).body.data).toMatchObject({ business: true, category: { name: 'Shopping' } });
    expect((await work(me)).body.data.workPaise).toBe(460_000);
    expect((await patch(null)).body.data.business).toBeNull();
    expect((await work(me)).body.data.workPaise).toBe(260_000);
    expect((await patch('yes')).status).toBe(400);
    expect((await patch(true, other)).status).toBe(404);
  });

  it('moves everything in a category that has no side of its own', async () => {
    const res = await request(app).patch(`/api/categories/${cats.Food.id}`).set(me.auth).send({ business: true });
    expect(res.status).toBe(200);
    expect((await work(me)).body.data.workPaise).toBe(580_000);
  });

  it('is empty for a month with nothing in it, and checks the range', async () => {
    const { body } = await work(me, 'from=2025-01-01T00:00:00Z&to=2025-02-01T00:00:00Z');
    expect(body.data).toEqual({ earnedPaise: 0, workPaise: 0, personalPaise: 0, profitPaise: 0, savedPaise: 0, items: [] });
    expect((await work(me, 'from=2026-11-01T00:00:00Z')).status).toBe(400);
    expect((await request(app).get('/api/dashboard/work')).status).toBe(401);
  });

  it('remembers the side of a repeating bill', async () => {
    const { body } = await request(app).post('/api/bills').set(me.auth).send({ title: 'Office rent', amountPaise: 500000, dueDate: '2025-03-05T00:00:00Z', repeat: 'MONTHLY' });
    const pay = async () => (await request(app).post(`/api/bills/${body.data.id}/pay`).set(me.auth)).body.data.lastTransactionId;
    const side = async (id) => (await request(app).get(`/api/transactions/${id}`).set(me.auth)).body.data.business;
    const first = await pay();
    expect(await side(first)).toBeNull();
    await request(app).patch(`/api/transactions/${first}`).set(me.auth).send({ business: true });
    expect(await side(await pay())).toBe(true);
  });

  it('puts the side in the CSV export', async () => {
    const { text } = await request(app).get('/api/account/export/transactions').set(me.auth);
    const lines = text.trim().split('\r\n');
    const at = lines[0].split(',').indexOf('side');
    const side = (title) => lines.find((l) => l.includes(`,${title},`)).split(',')[at];
    expect([side('Client lunch'), side('Something'), side('Salary'), side('To savings')]).toEqual(['work', 'personal', 'personal', '']);
  });
});
