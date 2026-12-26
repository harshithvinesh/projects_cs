// Demo data for local development and the public demo account. ALL DATA IS MADE UP.
//
//   npm run seed
//
// Creates (or resets) one demo user with 6 months of clients, sessions, bills, everyday spending
// and a few to-dos, shaped like a healthy consultant: ~₹60–85K a month earned, ~25–35% saved.
// Only the demo user's data is touched. Password: DEMO_PASSWORD env var, or the default below.
// The server also runs it for an existing demo account whose data has gone stale (refreshDemo).
require('../src/config/env');
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');
const { DEFAULT_CATEGORIES, WORK_CATEGORIES } = require('../src/lib/defaultCategories');
const { createLoan } = require('../src/modules/loans/loans.service');
const { createTrade, setPrice } = require('../src/modules/trades/trades.service');
const { toIstFields, istMonthStart, istDayKey, IST_OFFSET_MS } = require('../src/lib/dates');

const { DEMO_EMAIL } = require('../src/lib/demo');
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo-password-123';
const MONTHS = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

// Small deterministic random generator so every seed looks the same.
let state = 42;
function rand() {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
}
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (min, max) => Math.round(min + rand() * (max - min));

// Made-up clients. The two firms deduct 10% TDS (194J); individuals don't (PRD F13).
const CLIENTS = [
  ['Kumar Exports Pvt Ltd', 1000],
  ['Iyer & Co', 1000],
  ['Arjun Rao', 0],
  ['Priya Nair', 0],
  ['Sanjay Gupta', 0],
  ['Kavya Reddy', 0],
];
const FEES = [3000, 3500, 4000, 5000, 6000]; // ₹ per session

// Regular payments, seeded as bills (F18) with their past monthly payments.
// [title, category, method, rupees or [min, max], due day of month, subscription?]
const RECURRING = [
  ['Rent', 'Rent', 'NETBANKING', 18000, 5],
  ['Mobile recharge', 'Bills', 'UPI', 299, 9, true],
  ['SIP – index fund', 'Investment', 'NETBANKING', 5000, 10],
  ['Internet – fibre', 'Bills', 'UPI', 799, 12, true],
  ['Web hosting', 'Software & hosting', 'CARD', 699, 2, true],
  ['Electricity bill', 'Bills', 'NETBANKING', [900, 2200], 18],
];

// Everyday spending. [title, category, method, minRupees, maxRupees, items?]
const SPENDS = [
  ['Swiggy order', 'Food', 'UPI', 180, 650],
  ['Zomato order', 'Food', 'UPI', 200, 700],
  ['Chai & samosa', 'Food', 'UPI', 40, 120],
  ['Groceries – BigBasket', 'Food', 'UPI', 900, 2600, [['Rice 5kg', 420], ['Dal 1kg', 160], ['Vegetables', 340]]],
  ['Uber ride', 'Travel', 'UPI', 140, 520],
  ['Metro recharge', 'Travel', 'UPI', 200, 500],
  ['Train to a client', 'Client travel', 'UPI', 300, 900],
  ['Laptop charger', 'Equipment', 'CARD', 1500, 2800],
  ['Pharmacy', 'Health', 'CARD', 150, 1200],
  ['Amazon – headphones', 'Shopping', 'CARD', 1499, 3499, [['Wireless headphones', 1999]]],
  ['Decathlon – cricket kit', 'Shopping', 'CARD', 2500, 6500, [['Cricket bat', 2899], ['Batting gloves', 1199]]],
  ['Flipkart – keyboard', 'Shopping', 'UPI', 1800, 4200, [['Mechanical keyboard', 3299]]],
];

const TRADES = [
  ['Index fund', 'FUND', 212.5, 142, 0, 0, 163],
  ['Banyan Motors', 'STOCK', 25, 820, 10, 1010, 1064],
  ['Gold ETF', 'GOLD', 160, 63, 0, 0, 70],
  ['Coral Foods', 'STOCK', 30, 505, 0, 0, 452],
  ['Lantern Software', 'STOCK', 12, 1010, 0, 0, 1315],
  ['Monsoon Power', 'STOCK', 60, 134, 60, 208, 0],
  ['Kite Telecom', 'STOCK', 100, 61, 100, 52, 0],
];

function istDate(year, month, day, hour) {
  return new Date(Date.UTC(year, month, day, hour) - IST_OFFSET_MS);
}

async function seed() {
  state = 42;
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) await prisma.user.delete({ where: { id: existing.id } }); // cascades to all their data

  const user = await prisma.user.create({
    data: {
      ...(existing && { id: existing.id }), // the same id, so visitors who are looking around stay logged in
      email: DEMO_EMAIL,
      username: 'demo',
      name: 'Demo Consultant',
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      mood: 'RAINY', // already chosen, so visitors see a mood without being asked
      moodChosenAt: new Date(),
      roles: ['FREELANCER', 'INVESTOR'],
      rolesChosenAt: new Date(),
      upiId: 'demo@example', // not a real UPI ID, so nobody can pay it
      categories: { create: [...DEFAULT_CATEGORIES, ...WORK_CATEGORIES].map((c) => ({ ...c, rules: c.rules || [] })) },
    },
    include: { categories: true },
  });
  const userId = user.id;
  const category = Object.fromEntries(user.categories.map((c) => [c.name, c.id]));

  const clients = [];
  for (const [name, tdsRateBp] of CLIENTS) clients.push(await prisma.client.create({ data: { userId, name, tdsRateBp } }));

  // Bills first, so their past payments can use the bill fingerprint.
  const bills = [];
  for (const [title, cat, method, rupees, dueDay, subscription = false] of RECURRING) {
    const typical = Array.isArray(rupees) ? Math.round((rupees[0] + rupees[1]) / 2) : rupees;
    const bill = await prisma.bill.create({
      data: { userId, title, amountPaise: typical * 100, dueDate: new Date(), repeat: 'MONTHLY', subscription, categoryId: category[cat], method },
    });
    bills.push({ bill, cat, method, rupees, dueDay, lastPaid: null });
  }

  const now = new Date();
  const { year, month, day: today } = toIstFields(now);
  let sessionsMade = 0;
  let spends = 0;

  const addSession = async ({ client, date, feePaise, status }) => {
    const tdsPaise = Math.round((feePaise * client.tdsRateBp) / 10000);
    const c = await prisma.consultation.create({ data: { userId, clientId: client.id, date, feePaise, tdsPaise, status } });
    if (status === 'PAID') {
      const income = await prisma.transaction.create({
        data: {
          userId,
          type: 'INCOME',
          amountPaise: feePaise - tdsPaise, // what reached the bank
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
    sessionsMade += 1;
  };

  for (let m = MONTHS - 1; m >= 0; m -= 1) {
    const start = istMonthStart(year, month - m);
    const { year: y, month: mo } = toIstFields(start);
    const daysInMonth = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    const lastDay = m === 0 ? today : daysInMonth;
    // The current month is only partly over, so it gets a matching share of activity.
    const share = lastDay / daysInMonth;

    // Sessions: business grows over time. A few recent ones are still unpaid (for "You're owed").
    const sessions = Math.max(m === 0 ? 2 : 1, Math.round((between(10, 14) + (MONTHS - m)) * share));
    for (let i = 0; i < sessions; i += 1) {
      // In the current month, the first two land on the first days so "Earned" isn't empty early on.
      const day = m === 0 && i < 2 ? Math.min(i + 1, lastDay) : between(1, lastDay);
      const date = istDate(y, mo, day, between(10, 18));
      if (date > now) continue;
      const unpaid = (m === 0 && i >= 2 && rand() < 0.35) || (m === 1 && i === sessions - 1);
      await addSession({ client: pick(clients), date, feePaise: pick(FEES) * 100, status: unpaid ? 'UNPAID' : 'PAID' });
    }

    // Bills paid on their due day.
    for (const b of bills) {
      if (b.dueDay > lastDay) continue;
      const date = istDate(y, mo, b.dueDay, 9);
      if (date > now) continue;
      const rupees = Array.isArray(b.rupees) ? between(b.rupees[0], b.rupees[1]) : b.rupees;
      const tx = await prisma.transaction.create({
        data: {
          userId,
          type: 'EXPENSE',
          amountPaise: rupees * 100,
          date,
          title: b.bill.title,
          categoryId: category[b.cat],
          method: b.method,
          source: 'MANUAL',
          fingerprint: `bill:${b.bill.id}:${istDayKey(date)}`,
        },
      });
      b.lastPaid = { date, tx };
      spends += 1;
    }

    // Everyday spending.
    const count = Math.max(1, Math.round(between(14, 20) * share));
    for (let i = 0; i < count; i += 1) {
      const [title, cat, method, min, max, items] = pick(SPENDS);
      const date = istDate(y, mo, between(1, lastDay), between(8, 22));
      if (date > now) continue;
      const lineItems = (items || []).map(([name, rupees]) => ({ userId, name, unitPricePaise: rupees * 100, categoryId: category[cat] }));
      const amountPaise = lineItems.length ? lineItems.reduce((sum, it) => sum + it.unitPricePaise, 0) : between(min, max) * 100;
      await prisma.transaction.create({
        data: {
          userId,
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

  // Each bill: remember its latest payment, and point it at the next due date.
  for (const b of bills) {
    const { year: ny, month: nm, day: nd } = toIstFields(now);
    const nextDue = b.dueDay > nd ? istDate(ny, nm, b.dueDay, 9) : istDate(ny, nm + 1, b.dueDay, 9);
    await prisma.bill.update({
      where: { id: b.bill.id },
      data: {
        dueDate: nextDue,
        ...(b.lastPaid && { lastPaidAt: b.lastPaid.date, lastPaidDue: b.lastPaid.date, lastTransactionId: b.lastPaid.tx.id }),
      },
    });
  }

  // A yearly subscription, and one turned off (F33).
  await prisma.bill.createMany({
    data: [
      { userId, title: 'Website domain', amountPaise: 89900, dueDate: istDate(year, month + 3, 5, 9), repeat: 'YEARLY', subscription: true, categoryId: category.Bills, method: 'CARD' },
      { userId, title: 'Movie streaming', amountPaise: 49900, dueDate: istDate(year, month + 1, 2, 9), subscription: true, stoppedAt: now, categoryId: category.Bills, method: 'CARD' },
    ],
  });

  // A laptop on EMI (F32), due next month and part paid off before it was added here.
  await createLoan(userId, { name: 'Laptop', kind: 'LAPTOP', amountPaise: 6_000_000, rateBp: 1400, months: 12, paid: 4, dueDate: istDate(year, month + 1, 7, 9) });

  // Trades (F10), oldest first: name, kind, units, buy price, units sold, sale price, price now.
  for (const [name, kind, units, buy, sold, sale, price] of TRADES) {
    const { holdingId } = await createTrade(userId, {
      name, kind, side: 'BUY', quantityMilli: units * 1000, pricePaise: buy * 100, chargesPaise: 2000, date: istDate(year, month - 5, 9, 11),
    });
    if (sold) {
      await createTrade(userId, {
        holdingId, side: 'SELL', quantityMilli: sold * 1000, pricePaise: sale * 100, chargesPaise: 2500, date: istDate(year, month - 1, 16, 14),
      });
    }
    if (price) await setPrice(userId, holdingId, price * 100);
  }

  // A purchase just now so the "Latest purchase" card is fresh.
  await prisma.transaction.create({
    data: {
      userId,
      type: 'EXPENSE',
      amountPaise: 189900,
      date: new Date(now.getTime() - 60 * 1000),
      title: 'Amazon – laptop backpack',
      categoryId: category.Shopping,
      method: 'CARD',
      source: 'MANUAL',
      fingerprint: 'seed:latest',
      items: { create: [{ userId, name: 'Laptop backpack', unitPricePaise: 189900, categoryId: category.Shopping }] },
    },
  });
  spends += 1;

  // A few to-dos (F19), one already ticked off.
  const byName = Object.fromEntries(clients.map((c) => [c.name, c]));
  const inDays = (n) => new Date(now.getTime() + n * DAY_MS);
  await prisma.task.createMany({
    data: [
      { userId, title: 'Send invoice to Iyer & Co', clientId: byName['Iyer & Co'].id, dueDate: inDays(0) },
      { userId, title: 'Prepare Q4 strategy deck', clientId: byName['Kavya Reddy'].id, dueDate: inDays(3) },
      { userId, title: 'Upload last month’s SBI statement', dueDate: inDays(4) },
      { userId, title: 'Renew website domain' },
      { userId, title: 'Write up notes from the pricing call', clientId: byName['Arjun Rao'].id, done: true, doneAt: inDays(-0.5) },
    ],
  });

  // Two planned buys (F35), one already saving with last month set aside.
  const monthKey = (n) => istDayKey(istMonthStart(year, month + n)).slice(0, 7);
  const desk = await prisma.plannedBuy.create({
    data: { userId, name: 'Standing desk', pricePaise: 2_400_000, buyBy: monthKey(2), categoryId: category.Shopping },
  });
  await prisma.setAside.create({ data: { userId, plannedBuyId: desk.id, month: monthKey(-1), amountPaise: 800_000 } });
  await prisma.plannedBuy.create({
    data: { userId, name: 'New phone', pricePaise: 4_500_000, buyBy: monthKey(5), categoryId: category.Shopping },
  });

  return { email: DEMO_EMAIL, clients: clients.length, sessions: sessionsMade, expenses: spends, bills: bills.length, tasks: 5, plannedBuys: 2, loans: 1 };
}

// The dates count back from the day it was filled, so without this the demo opens empty in a new month.
// shortcut: only checked when the server starts, move to a daily job once it stays awake (paid plan).
async function refreshDemo() {
  const demo = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (demo && Date.now() - demo.createdAt > DAY_MS) await seed();
}

async function main() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed in production without --force');
  }
  const stats = await seed();
  console.log('Demo data ready (all made up):');
  console.table(stats);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { refreshDemo };
