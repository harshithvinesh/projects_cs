const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { istMonthKey } = require('../../lib/dates');
const { isDemoEmail } = require('../../lib/demo');

// Monthly budget (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md). A month's budget is
// its own row, else the latest earlier row that isn't one-off, else none.

const MAX_BACK = 24; // months before this one that can be read or edited
const MAX_AHEAD = 12;
const MAX_SPAN = 24; // months in one list

// "YYYY-MM" <-> a running month number, so ranges are plain arithmetic.
const toIndex = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};
const toKey = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;

function checkInRange(month, now) {
  const cur = toIndex(istMonthKey(now));
  const i = toIndex(month);
  if (i < cur - MAX_BACK || i > cur + MAX_AHEAD) {
    throw new AppError('VALIDATION_ERROR', 400, `Pick a month from ${toKey(cur - MAX_BACK)} to ${toKey(cur + MAX_AHEAD)}.`);
  }
}

function assertNotDemo(user) {
  if (isDemoEmail(user.email)) throw new AppError('DEMO_READ_ONLY', 403, "The demo account's budget can't be saved.");
}

const entry = (month, row, source) => ({
  month,
  amountPaise: row ? row.amountPaise : null,
  source,
  oneOff: source === 'set' ? row.oneOff : false,
});

async function listBudgets(userId, { from, to } = {}, now = new Date()) {
  const cur = toIndex(istMonthKey(now));
  const end = to ? toIndex(to) : cur;
  const start = from ? toIndex(from) : end - 5;
  if (start > end) throw new AppError('VALIDATION_ERROR', 400, '"from" must not be after "to".');
  if (end - start + 1 > MAX_SPAN) throw new AppError('VALIDATION_ERROR', 400, `At most ${MAX_SPAN} months at a time.`);
  checkInRange(toKey(start), now);
  checkInRange(toKey(end), now);

  // Every row up to the end of the range: earlier ones may carry into it.
  const rows = await prisma.budget.findMany({
    where: { userId, month: { lte: toKey(end) } },
    orderBy: { month: 'asc' },
  });
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  let carried = null;
  for (const r of rows) if (toIndex(r.month) < start && !r.oneOff) carried = r;

  const out = [];
  for (let i = start; i <= end; i += 1) {
    const month = toKey(i);
    const own = byMonth.get(month);
    if (own) {
      out.push(entry(month, own, 'set'));
      if (!own.oneOff) carried = own;
    } else {
      out.push(carried ? entry(month, carried, 'carried') : entry(month, null, 'none'));
    }
  }
  return out;
}

async function setBudget(user, month, { amountPaise, oneOff }, now = new Date()) {
  assertNotDemo(user);
  checkInRange(month, now);
  const row = await prisma.budget.upsert({
    where: { userId_month: { userId: user.id, month } },
    create: { userId: user.id, month, amountPaise, oneOff },
    update: { amountPaise, oneOff },
  });
  return entry(month, row, 'set');
}

async function clearBudget(user, month, now = new Date()) {
  assertNotDemo(user);
  checkInRange(month, now);
  await prisma.budget.deleteMany({ where: { userId: user.id, month } });
}

module.exports = { listBudgets, setBudget, clearBudget };
