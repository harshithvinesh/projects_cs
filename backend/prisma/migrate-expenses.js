// One-off: copy legacy Expense records into Transaction (see docs/DATABASE.md §6).
//
//   node prisma/migrate-expenses.js --dry-run   # show what would happen
//   node prisma/migrate-expenses.js             # do it
//
// Safe to run more than once: each expense maps to the fingerprint "expense:<id>",
// and existing transactions/categories are left alone. Expense records are NOT deleted.
require('../src/config/env'); // loads .env and checks DATABASE_URL etc.
const prisma = require('../src/config/prisma');
const { DEFAULT_CATEGORIES } = require('../src/lib/defaultCategories');

async function ensureCategory(userId, name, kind, extra = {}, dryRun) {
  const existing = await prisma.category.findUnique({
    where: { userId_name: { userId, name } },
  });
  if (existing) return { category: existing, created: false };
  if (dryRun) return { category: { id: `(new ${name})` }, created: true };
  const category = await prisma.category.create({
    data: { userId, name, kind, rules: [], ...extra },
  });
  return { category, created: true };
}

async function migrateExpenses({ dryRun = false } = {}) {
  const stats = { users: 0, categoriesCreated: 0, expenses: 0, created: 0, alreadyMigrated: 0 };

  const users = await prisma.user.findMany({ select: { id: true } });
  stats.users = users.length;

  for (const { id: userId } of users) {
    // Every user gets the default categories.
    for (const c of DEFAULT_CATEGORIES) {
      const { created } = await ensureCategory(
        userId,
        c.name,
        c.kind,
        { icon: c.icon, rules: c.rules || [] },
        dryRun,
      );
      if (created) stats.categoriesCreated += 1;
    }

    const expenses = await prisma.expense.findMany({ where: { userId } });
    for (const expense of expenses) {
      stats.expenses += 1;
      const fingerprint = `expense:${expense.id}`;

      const done = await prisma.transaction.findUnique({
        where: { userId_fingerprint: { userId, fingerprint } },
      });
      if (done) {
        stats.alreadyMigrated += 1;
        continue;
      }

      const categoryName = (expense.category || 'Other').trim() || 'Other';
      const { category, created } = await ensureCategory(
        userId,
        categoryName,
        'EXPENSE',
        {},
        dryRun,
      );
      if (created) stats.categoriesCreated += 1;

      if (!dryRun) {
        await prisma.transaction.create({
          data: {
            userId,
            type: 'EXPENSE',
            amountPaise: Math.round(expense.amount * 100),
            date: expense.date,
            title: expense.title,
            categoryId: category.id,
            source: 'MANUAL',
            fingerprint,
            createdAt: expense.createdAt,
          },
        });
      }
      stats.created += 1;
    }
  }

  return stats;
}

module.exports = { migrateExpenses };

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  migrateExpenses({ dryRun })
    .then((stats) => {
      console.log(dryRun ? 'DRY RUN — nothing was written.' : 'Migration finished.');
      console.table(stats);
    })
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
