// Numbers for the dashboard (docs/PRD.md §7, docs/DATABASE.md §5). All periods are IST.
const { Prisma } = require('@prisma/client');
const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { isDemoEmail } = require('../../lib/demo');
const {
  toIstFields,
  istMonthStart,
  istDayStart,
  istMonthKey,
  istDayKey,
  currentIstMonth,
  previousPeriod,
} = require('../../lib/dates');

const DAY_MS = 24 * 60 * 60 * 1000;
const SPARK_DAYS = 30;

function inRange(from, to) {
  return { gte: from, lt: to };
}

async function totals(userId, from, to) {
  const [byType, consultations] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, date: inRange(from, to) },
      _sum: { amountPaise: true },
    }),
    prisma.consultation.findMany({
      where: { userId, date: inRange(from, to), status: { not: 'CANCELLED' } },
      select: { clientId: true },
    }),
  ]);
  const sum = (type) => byType.find((row) => row.type === type)?._sum.amountPaise ?? 0;
  const earnedPaise = sum('INCOME');
  const spentPaise = sum('EXPENSE');
  return {
    clients: new Set(consultations.map((c) => c.clientId)).size,
    consultations: consultations.length,
    earnedPaise,
    spentPaise,
    savedPaise: earnedPaise - spentPaise,
  };
}

// % change, or null when there's nothing to compare against.
function pctChange(now, before) {
  if (!before) return null;
  return Math.round(((now - before) / Math.abs(before)) * 1000) / 10;
}

async function summary(userId, range) {
  const { from, to } = range.from && range.to ? range : currentIstMonth();
  const prev = previousPeriod(from, to);
  const [current, previous] = await Promise.all([totals(userId, from, to), totals(userId, prev.from, prev.to)]);
  return {
    from,
    to,
    ...current,
    previous,
    change: {
      clients: pctChange(current.clients, previous.clients),
      earned: pctChange(current.earnedPaise, previous.earnedPaise),
      spent: pctChange(current.spentPaise, previous.spentPaise),
      saved: pctChange(current.savedPaise, previous.savedPaise),
    },
  };
}

// One row per IST month, oldest first — for the clients-vs-earnings line chart.
async function trend(userId, { months }) {
  const { year, month } = toIstFields(new Date());
  const from = istMonthStart(year, month - (months - 1));
  const to = istMonthStart(year, month + 1);

  const [transactions, consultations] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, date: inRange(from, to), type: { in: ['INCOME', 'EXPENSE'] } },
      select: { date: true, type: true, amountPaise: true },
    }),
    prisma.consultation.findMany({
      where: { userId, date: inRange(from, to), status: { not: 'CANCELLED' } },
      select: { date: true, clientId: true },
    }),
  ]);

  const buckets = new Map();
  for (let i = 0; i < months; i += 1) {
    const key = istMonthKey(istMonthStart(year, month - (months - 1) + i));
    buckets.set(key, { month: key, clients: new Set(), consultations: 0, earnedPaise: 0, spentPaise: 0 });
  }
  for (const t of transactions) {
    const bucket = buckets.get(istMonthKey(t.date));
    if (!bucket) continue;
    if (t.type === 'INCOME') bucket.earnedPaise += t.amountPaise;
    else bucket.spentPaise += t.amountPaise;
  }
  for (const c of consultations) {
    const bucket = buckets.get(istMonthKey(c.date));
    if (!bucket) continue;
    bucket.consultations += 1;
    bucket.clients.add(c.clientId);
  }
  return [...buckets.values()].map((b) => ({ ...b, clients: b.clients.size }));
}

function latestPurchase(userId) {
  return prisma.transaction.findFirst({
    where: { userId, type: 'EXPENSE' },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    include: { category: true, items: true },
  });
}

// Latest expenses (with their items) plus a 30-day daily spend line per category.
async function recentPurchases(userId, { limit }) {
  const purchases = await prisma.transaction.findMany({
    where: { userId, type: 'EXPENSE' },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: limit,
    include: { category: true, items: true },
  });

  const { year, month, day } = toIstFields(new Date());
  const sparkFrom = istDayStart(year, month, day - (SPARK_DAYS - 1));
  const categoryIds = [...new Set(purchases.map((p) => p.categoryId).filter(Boolean))];
  const recent = categoryIds.length
    ? await prisma.transaction.findMany({
        where: { userId, type: 'EXPENSE', categoryId: { in: categoryIds }, date: { gte: sparkFrom } },
        select: { categoryId: true, date: true, amountPaise: true },
      })
    : [];

  const dayKeys = Array.from({ length: SPARK_DAYS }, (_, i) => istDayKey(new Date(sparkFrom.getTime() + i * DAY_MS)));
  const spark = Object.fromEntries(categoryIds.map((id) => [id, Object.fromEntries(dayKeys.map((k) => [k, 0]))]));
  for (const t of recent) {
    const key = istDayKey(t.date);
    if (key in spark[t.categoryId]) spark[t.categoryId][key] += t.amountPaise;
  }

  return purchases.map((p) => ({
    ...p,
    spark: p.categoryId ? dayKeys.map((k) => spark[p.categoryId][k]) : null,
  }));
}

// Spending per category for a period (default: this IST month), largest first.
async function topCategories(userId, { from, to, limit }) {
  const range = from && to ? { from, to } : currentIstMonth();
  const groups = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: inRange(range.from, range.to) },
    _sum: { amountPaise: true },
  });
  const top = groups
    .map((g) => ({ categoryId: g.categoryId, spentPaise: g._sum.amountPaise ?? 0 }))
    .sort((a, b) => b.spentPaise - a.spentPaise)
    .slice(0, limit);
  const ids = top.map((t) => t.categoryId).filter(Boolean);
  const categories = ids.length
    ? await prisma.category.findMany({ where: { userId, id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return top.map((t) => ({ categoryId: t.categoryId, name: names.get(t.categoryId) ?? 'Uncategorized', spentPaise: t.spentPaise }));
}

// ---------- Overview layout (one per account; null = default) ----------
function assertNotDemo(user) {
  if (isDemoEmail(user.email)) {
    throw new AppError('DEMO_READ_ONLY', 403, "The demo account's layout can't be saved.");
  }
}

async function getLayout(userId) {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: { dashboardLayout: true } });
  return row?.dashboardLayout ?? null;
}

async function saveLayout(user, layout) {
  assertNotDemo(user);
  const row = await prisma.user.update({ where: { id: user.id }, data: { dashboardLayout: layout }, select: { dashboardLayout: true } });
  return row.dashboardLayout;
}

async function resetLayout(user) {
  assertNotDemo(user);
  await prisma.user.update({ where: { id: user.id }, data: { dashboardLayout: Prisma.DbNull } }); // SQL NULL, not a JSON null
}

// TDS clients deducted (PRD F13): paid sessions dated in [from, to), per client, largest first.
async function tdsTotals(userId, { from, to }) {
  const groups = await prisma.consultation.groupBy({
    by: ['clientId'],
    where: { userId, status: 'PAID', date: inRange(from, to), tdsPaise: { gt: 0 } },
    _sum: { tdsPaise: true },
  });
  const names = await prisma.client.findMany({
    where: { userId, id: { in: groups.map((g) => g.clientId) } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(names.map((c) => [c.id, c.name]));
  const clients = groups
    .map((g) => ({ clientId: g.clientId, name: nameOf.get(g.clientId), tdsPaise: g._sum.tdsPaise }))
    .sort((a, b) => b.tdsPaise - a.tdsPaise || a.name.localeCompare(b.name));
  return { totalPaise: clients.reduce((t, c) => t + c.tdsPaise, 0), clients };
}

module.exports = { summary, trend, latestPurchase, recentPurchases, topCategories, tdsTotals, getLayout, saveLayout, resetLayout };
