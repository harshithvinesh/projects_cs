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
  yearRange,
  IST_OFFSET_MS,
} = require('../../lib/dates');

const { monthTarget } = require('../targets/targets.service');
const { isWork } = require('../../lib/work');
const { fyOf, fyMonthsLeft, ratesFor, neededBilling } = require('../../lib/tax');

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

// Work vs personal for a period (PRD F16; default: this IST month). Profit counts work money only, so a salary
// isn't in it; saved is everything earned minus everything spent. Items: largest first.
async function workOverview(userId, range) {
  const { from, to } = range.from && range.to ? range : currentIstMonth();
  const [groups, categories] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type', 'business', 'categoryId'],
      where: { userId, type: { in: ['INCOME', 'EXPENSE'] }, date: inRange(from, to) },
      _sum: { amountPaise: true },
    }),
    prisma.category.findMany({ where: { userId }, select: { id: true, name: true, business: true } }),
  ]);
  const categoryOf = new Map(categories.map((c) => [c.id, c]));
  const items = new Map(); // one per category and side
  let earnedPaise = 0;
  let otherIncomePaise = 0;
  for (const g of groups) {
    const category = categoryOf.get(g.categoryId);
    const business = isWork({ ...g, category });
    const paise = g._sum.amountPaise;
    if (g.type === 'INCOME') {
      if (business) earnedPaise += paise;
      else otherIncomePaise += paise;
      continue;
    }
    const key = `${g.categoryId}:${business}`;
    const item = items.get(key) ?? { categoryId: g.categoryId, name: category?.name ?? 'Uncategorized', business, spentPaise: 0 };
    item.spentPaise += paise;
    items.set(key, item);
  }
  const list = [...items.values()].sort((a, b) => b.spentPaise - a.spentPaise || a.name.localeCompare(b.name));
  const spent = (business) => list.reduce((sum, i) => sum + (i.business === business ? i.spentPaise : 0), 0);
  const workPaise = spent(true);
  const personalPaise = spent(false);
  return {
    earnedPaise,
    workPaise,
    personalPaise,
    profitPaise: earnedPaise - workPaise,
    savedPaise: earnedPaise + otherIncomePaise - workPaise - personalPaise,
    items: list,
  };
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

// ---------- Analytics: one Indian financial year (Autumn's "Your year" page) ----------
// The same IST wall-clock moment one year earlier.
const yearEarlier = (date) => {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  return new Date(d.getTime() - IST_OFFSET_MS);
};

// Weekday (0 = Monday) and 4-hour slot (0–5) of an instant, in IST.
function istWeekSlot(date) {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  return { weekday: (d.getUTCDay() + 6) % 7, slot: Math.floor(d.getUTCHours() / 4) };
}

async function yearOverview(userId, { fy }) {
  const { from, to, compareTo, monthsIn } = yearRange(fy);
  const [transactions, lastYear, consultations, tds] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, date: inRange(from, to), type: { in: ['INCOME', 'EXPENSE'] } },
      select: { date: true, type: true, amountPaise: true, categoryId: true, consultation: { select: { clientId: true } } },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, type: 'EXPENSE', date: inRange(yearEarlier(from), yearEarlier(compareTo)) },
      _sum: { amountPaise: true },
    }),
    prisma.consultation.findMany({
      where: { userId, date: inRange(from, to), status: { not: 'CANCELLED' } },
      select: { clientId: true },
    }),
    tdsTotals(userId, { from, to }),
  ]);

  const months = new Map();
  for (let i = 0; i < 12; i += 1) {
    const key = istMonthKey(istMonthStart(fy, 3 + i));
    months.set(key, { month: key, earnedPaise: 0, spentPaise: 0, byCategory: new Map() });
  }
  const yearByCategory = new Map();
  const byClient = new Map();
  let otherIncomePaise = 0;
  const heat = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0, 0]);
  const add = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);

  for (const t of transactions) {
    const m = months.get(istMonthKey(t.date));
    if (!m) continue;
    if (t.type === 'INCOME') {
      m.earnedPaise += t.amountPaise;
      if (t.consultation) add(byClient, t.consultation.clientId, t.amountPaise);
      else otherIncomePaise += t.amountPaise;
    } else {
      m.spentPaise += t.amountPaise;
      add(m.byCategory, t.categoryId, t.amountPaise);
      add(yearByCategory, t.categoryId, t.amountPaise);
      const { weekday, slot } = istWeekSlot(t.date);
      heat[weekday][slot] += t.amountPaise;
    }
  }

  const categoryIds = [...yearByCategory.keys()].filter(Boolean);
  const clientIds = [...byClient.keys()];
  const [categoryRows, clientRows] = await Promise.all([
    categoryIds.length ? prisma.category.findMany({ where: { userId, id: { in: categoryIds } }, select: { id: true, name: true } }) : [],
    clientIds.length ? prisma.client.findMany({ where: { userId, id: { in: clientIds } }, select: { id: true, name: true } }) : [],
  ]);
  const categoryName = new Map(categoryRows.map((c) => [c.id, c.name]));
  const nameOfCategory = (id) => categoryName.get(id) ?? 'Uncategorized';
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));
  const lastYearOf = new Map(lastYear.map((g) => [g.categoryId, g._sum.amountPaise ?? 0]));

  const monthRows = [...months.values()].map(({ byCategory, ...m }) => {
    const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    return { ...m, topCategory: top ? { name: nameOfCategory(top[0]), spentPaise: top[1] } : null };
  });
  const earnedPaise = monthRows.reduce((n, m) => n + m.earnedPaise, 0);
  const spentPaise = monthRows.reduce((n, m) => n + m.spentPaise, 0);

  return {
    fy,
    from,
    to,
    monthsIn,
    clients: new Set(consultations.map((c) => c.clientId)).size,
    consultations: consultations.length,
    months: monthRows,
    totals: { earnedPaise, spentPaise, savedPaise: earnedPaise - spentPaise },
    categories: [...yearByCategory.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([categoryId, paise]) => ({ categoryId, name: nameOfCategory(categoryId), spentPaise: paise, lastYearPaise: lastYearOf.get(categoryId) ?? 0 })),
    clientEarnings: [...byClient.entries()]
      .map(([clientId, paise]) => ({ clientId, name: clientName.get(clientId) ?? 'Client', earnedPaise: paise }))
      .sort((a, b) => b.earnedPaise - a.earnedPaise || a.name.localeCompare(b.name)),
    otherIncomePaise,
    heat,
    tdsPaise: tds.totalPaise,
  };
}

// Income target card (spec: docs/superpowers/specs/2026-12-10-income-target-design.md §4). Always the
// current IST month. `keepPaise` overrides the saved target (the editor's live preview, the demo's tab).
const AVG_DAYS = 90;
async function targetOverview(userId, { keepPaise } = {}, now = new Date()) {
  const { year, month, day } = toIstFields(now);
  const monthFrom = istMonthStart(year, month);
  const monthTo = istMonthStart(year, month + 1);
  const fyFrom = istMonthStart(month >= 3 ? year : year - 1, 3);
  const counted = { userId, status: { not: 'CANCELLED' } };

  const [thisMonth, before, recent, saved] = await Promise.all([
    prisma.consultation.groupBy({
      by: ['status'],
      where: { ...counted, date: { gte: monthFrom, lt: monthTo } },
      _sum: { feePaise: true, tdsPaise: true },
    }),
    prisma.consultation.aggregate({ where: { ...counted, date: { gte: fyFrom, lt: monthFrom } }, _sum: { feePaise: true } }),
    prisma.consultation.aggregate({
      where: { ...counted, date: { gte: new Date(now.getTime() - AVG_DAYS * DAY_MS), lte: now } },
      _avg: { feePaise: true },
    }),
    keepPaise === undefined ? monthTarget(userId, istMonthKey(now), now) : null,
  ]);

  const sum = (status, key) => thisMonth.find((g) => g.status === status)?._sum[key] ?? 0;
  const billedPaise = sum('PAID', 'feePaise') + sum('UNPAID', 'feePaise');
  const receivedPaise = sum('PAID', 'feePaise') - sum('PAID', 'tdsPaise');
  const owedPaise = sum('UNPAID', 'feePaise') - sum('UNPAID', 'tdsPaise');
  const avgFeePaise = recent._avg.feePaise == null ? null : Math.round(recent._avg.feePaise);
  const keep = keepPaise ?? saved.keepPaise;
  const { fy: ratesFy, table } = ratesFor(fyOf(now));

  const out = {
    month: istMonthKey(now),
    keepPaise: keep ?? null,
    source: keepPaise === undefined ? saved.source : 'preview',
    billedPaise,
    receivedPaise,
    owedPaise,
    avgFeePaise,
    neededPaise: null,
    ratePct: null,
    estTaxPaise: null,
    keptSoFarPaise: null,
    sessionsMore: null,
    pace: null,
    estimate: 'no_target',
    ratesFy,
  };
  if (keep == null) return out;

  const need = neededBilling({ keepPaise: keep, fyBilledBeforePaise: before._sum.feePaise ?? 0, monthsLeft: fyMonthsLeft(now), table });
  if (need.overLimit) return { ...out, estimate: 'over_limit' };

  const rate = need.ratePct / 100;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const expectedPaise = Math.round((need.neededPaise * day) / daysInMonth);
  let sessionsMore = null;
  if (billedPaise >= need.neededPaise) sessionsMore = 0;
  else if (avgFeePaise) sessionsMore = Math.ceil((need.neededPaise - billedPaise) / avgFeePaise);
  return {
    ...out,
    estimate: 'ok',
    neededPaise: need.neededPaise,
    ratePct: need.ratePct,
    estTaxPaise: Math.round(need.neededPaise * rate),
    keptSoFarPaise: Math.round(billedPaise * (1 - rate)),
    sessionsMore,
    pace: { expectedPaise, daysElapsed: day, daysInMonth, onPace: billedPaise >= expectedPaise },
  };
}

module.exports = { targetOverview, summary, trend, latestPurchase, recentPurchases, topCategories, workOverview, tdsTotals, yearOverview, getLayout, saveLayout, resetLayout };
