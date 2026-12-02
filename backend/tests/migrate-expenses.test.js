import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma, resetDb, migrateExpenses } from './helpers.js';

describe('migrate-expenses script', () => {
  let userId;

  beforeAll(async () => {
    await resetDb();
    // A user created before categories existed, with legacy Float expenses.
    const user = await prisma.user.create({
      data: { email: 'legacy@example.com', username: 'legacy', passwordHash: 'x' },
    });
    userId = user.id;
    await prisma.expense.createMany({
      data: [
        { userId, title: 'Chai', amount: 12.5, category: 'Food' },
        { userId, title: 'Cricket bat', amount: 1999.99, category: 'Sports' },
        { userId, title: 'Rounding check', amount: 0.1 + 0.2, category: 'Food' },
      ],
    });
  });
  afterAll(() => prisma.$disconnect());

  it('dry run writes nothing', async () => {
    const stats = await migrateExpenses({ dryRun: true });
    expect(stats.created).toBe(3);
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.category.count()).toBe(0);
  });

  it('converts amounts to integer paise and keeps categories', async () => {
    const stats = await migrateExpenses();
    expect(stats.created).toBe(3);

    const txs = await prisma.transaction.findMany({ where: { userId }, include: { category: true } });
    const byTitle = Object.fromEntries(txs.map((t) => [t.title, t]));
    expect(byTitle.Chai.amountPaise).toBe(1250);
    expect(byTitle['Cricket bat'].amountPaise).toBe(199999);
    expect(byTitle['Rounding check'].amountPaise).toBe(30);
    expect(byTitle['Cricket bat'].category.name).toBe('Sports'); // custom category created
    expect(byTitle.Chai.category.name).toBe('Food'); // matched to the default
    expect(txs.every((t) => t.type === 'EXPENSE' && t.source === 'MANUAL')).toBe(true);
  });

  it('is safe to run again (no duplicates)', async () => {
    const stats = await migrateExpenses();
    expect(stats.created).toBe(0);
    expect(stats.alreadyMigrated).toBe(3);
    expect(await prisma.transaction.count({ where: { userId } })).toBe(3);
    expect(await prisma.expense.count({ where: { userId } })).toBe(3); // legacy data kept
  });
});
