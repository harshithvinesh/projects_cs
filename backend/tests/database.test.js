// Rules PostgreSQL enforces on its own, even if a bug skips the API's validation.
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers.js';

async function makeUser(email) {
  return prisma.user.create({ data: { email, username: email.split('@')[0], passwordHash: 'not-a-real-hash' } });
}

describe('database rules', () => {
  beforeEach(resetDb);

  it('rejects a transaction whose amount is not positive', async () => {
    const user = await makeUser('db-rules@example.com');
    await expect(
      prisma.transaction.create({
        data: { userId: user.id, type: 'EXPENSE', amountPaise: 0, date: new Date(), title: 'Zero', fingerprint: 'manual:zero' },
      }),
    ).rejects.toThrow();
  });

  it('deleting a user deletes everything they own (cascade)', async () => {
    const user = await makeUser('cascade@example.com');
    const client = await prisma.client.create({ data: { userId: user.id, name: 'Made-up Client' } });
    const income = await prisma.transaction.create({
      data: { userId: user.id, type: 'INCOME', amountPaise: 150000, date: new Date(), title: 'Session', fingerprint: 'manual:s1' },
    });
    await prisma.consultation.create({
      data: { userId: user.id, clientId: client.id, date: new Date(), feePaise: 150000, status: 'PAID', transactionId: income.id },
    });

    await prisma.user.delete({ where: { id: user.id } });

    expect(await prisma.client.count()).toBe(0);
    expect(await prisma.consultation.count()).toBe(0);
    expect(await prisma.transaction.count()).toBe(0);
  });
});
