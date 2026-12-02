// Demo data for local development and the public demo account. ALL DATA IS MADE UP.
//
//   npm run seed
//
// Creates (or resets) one demo user with 6 months of clients, consultations and spending.
// Only the demo user's data is touched. Password: DEMO_PASSWORD env var, or the default below.
require('../src/config/env');
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');
const { DEFAULT_CATEGORIES } = require('../src/lib/defaultCategories');
const { toIstFields, istMonthStart, IST_OFFSET_MS } = require('../src/lib/dates');

const DEMO_EMAIL = 'demo@example.com';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo-password-123';
const MONTHS = 6;

// Small deterministic random generator so every seed looks the same.
let state = 42;
function rand() {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
}
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (min, max) => Math.round(min + rand() * (max - min));

const CLIENTS = ['Ravi Kumar', 'Meena Iyer', 'Arjun Rao', 'Priya Nair', 'Sanjay Gupta', 'Kavya Reddy'];

// [title, category, method, minRupees, maxRupees, items?]
const SPENDS = [
  ['Swiggy order', 'Food', 'UPI', 180, 650],
  ['Zomato order', 'Food', 'UPI', 200, 700],
  ['Groceries – BigBasket', 'Food', 'UPI', 900, 2600, [['Rice 5kg', 420], ['Dal 1kg', 160], ['Vegetables', 340]]],
  ['Uber ride', 'Travel', 'UPI', 140, 520],
  ['Metro recharge', 'Travel', 'UPI', 200, 500],
  ['Electricity bill', 'Bills', 'NETBANKING', 900, 2200],
  ['Mobile recharge', 'Bills', 'UPI', 299, 699],
  ['Pharmacy', 'Health', 'CARD', 150, 1200],
  ['Amazon – headphones', 'Shopping', 'CARD', 1499, 3499, [['Wireless headphones', 1999]]],
  ['Decathlon – cricket kit', 'Shopping', 'CARD', 2500, 6500, [['Cricket bat', 2899], ['Batting gloves', 1199]]],
  ['Flipkart – keyboard', 'Shopping', 'UPI', 1800, 4200, [['Mechanical keyboard', 3299]]],
  ['SIP – index fund', 'Investment', 'NETBANKING', 5000, 5000],
];

function istDate(year, month, day, hour) {
  return new Date(Date.UTC(year, month, day, hour) - IST_OFFSET_MS);
}

async function seed() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed in production without --force');
  }

  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) await prisma.user.delete({ where: { id: existing.id } }); // cascades to all their data

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      username: 'demo',
      name: 'Demo Consultant',
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })) },
    },
    include: { categories: true },
  });
  const category = Object.fromEntries(user.categories.map((c) => [c.name, c.id]));

  const clients = [];
  for (const name of CLIENTS) {
    clients.push(await prisma.client.create({ data: { userId: user.id, name } }));
  }

  const now = new Date();
  const { year, month, day: today } = toIstFields(now);
  let consultations = 0;
  let spends = 0;

  for (let m = MONTHS - 1; m >= 0; m -= 1) {
    const start = istMonthStart(year, month - m);
    const { year: y, month: mo } = toIstFields(start);
    const lastDay = m === 0 ? today : new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();

    // Business grows over time: more sessions in recent months.
    // The current month is only partly over, so it gets a matching share of activity.
    const daysInMonth = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    const share = lastDay / daysInMonth;
    const sessions = Math.max(1, Math.round((between(6, 9) + (MONTHS - m)) * share));
    for (let i = 0; i < sessions; i += 1) {
      const date = istDate(y, mo, between(1, lastDay), between(10, 18));
      if (date > now) continue;
      const client = pick(clients);
      const feePaise = pick([1500, 2000, 2500, 3000, 4000]) * 100;
      const status = m === 0 && rand() < 0.25 ? 'UNPAID' : 'PAID';
      const c = await prisma.consultation.create({
        data: { userId: user.id, clientId: client.id, date, feePaise, status },
      });
      if (status === 'PAID') {
        const income = await prisma.transaction.create({
          data: {
            userId: user.id,
            type: 'INCOME',
            amountPaise: feePaise,
            date,
            title: `Consultation – ${client.name}`,
            categoryId: category.Consulting,
            method: 'UPI',
            source: 'MANUAL',
            fingerprint: `consultation:${c.id}`,
          },
        });
        await prisma.consultation.update({ where: { id: c.id }, data: { transactionId: income.id } });
      }
      consultations += 1;
    }

    // Rent on the 1st, then everyday spending.
    const rentDate = istDate(y, mo, 1, 9);
    const daily = [['Rent', 'Rent', 'NETBANKING', 18000, 18000], ...Array.from({ length: Math.max(1, Math.round(between(14, 22) * share)) }, () => pick(SPENDS))];
    for (let i = 0; i < daily.length; i += 1) {
      const [title, cat, method, min, max, items] = daily[i];
      const date = i === 0 ? rentDate : istDate(y, mo, between(1, lastDay), between(8, 22));
      if (date > now) continue;
      const lineItems = (items || []).map(([name, rupees]) => ({
        userId: user.id,
        name,
        unitPricePaise: rupees * 100,
        categoryId: category[cat],
      }));
      const amountPaise = lineItems.length
        ? lineItems.reduce((sum, item) => sum + item.unitPricePaise, 0)
        : between(min, max) * 100;
      await prisma.transaction.create({
        data: {
          userId: user.id,
          type: 'EXPENSE',
          amountPaise,
          date,
          title,
          categoryId: category[cat],
          method,
          source: 'MANUAL',
          fingerprint: `seed:${m}:${i}`,
          items: { create: lineItems },
        },
      });
      spends += 1;
    }
  }

  // A purchase today so the "Latest purchase" card is fresh.
  await prisma.transaction.create({
    data: {
      userId: user.id,
      type: 'EXPENSE',
      amountPaise: 189900,
      date: new Date(now.getTime() - 60 * 1000),
      title: 'Amazon – laptop backpack',
      categoryId: category.Shopping,
      method: 'CARD',
      source: 'MANUAL',
      fingerprint: 'seed:latest',
      items: { create: [{ userId: user.id, name: 'Laptop backpack', unitPricePaise: 189900, categoryId: category.Shopping }] },
    },
  });

  return { email: DEMO_EMAIL, clients: clients.length, consultations, expenses: spends + 1 };
}

seed()
  .then((stats) => {
    console.log('Demo data ready (all made up):');
    console.table(stats);
  })
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
