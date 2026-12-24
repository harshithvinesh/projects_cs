const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { toCsv, rupees } = require('../../lib/csv');
const { istDateTime, istDayKey } = require('../../lib/dates');
const { schedule } = require('../../lib/loan');
const { isWork } = require('../../lib/work');
const { isDemoEmail } = require('../../lib/demo');
const { log, errorFields } = require('../../lib/logger');
const { listAll: listAllInvoices } = require('../invoices/invoices.service');
const { getBook } = require('../trades/trades.service');
const { anonUserId } = require('../../lib/anonId');

const byDate = [{ date: 'desc' }, { id: 'desc' }];

// PRD F12: everything the user stored, one CSV per kind of record. Amounts come as rupees
// (for spreadsheets) and paise (exact, as stored). Dates are IST.
const EXPORTS = {
  async transactions(userId) {
    const rows = await prisma.transaction.findMany({
      where: { userId },
      include: { category: true, items: true },
      orderBy: byDate,
    });
    return toCsv(
      [
        { header: 'date_ist', value: (t) => istDateTime(t.date) },
        { header: 'type', value: (t) => t.type },
        { header: 'title', value: (t) => t.title },
        { header: 'merchant', value: (t) => t.merchant },
        { header: 'category', value: (t) => t.category?.name },
        { header: 'side', value: (t) => (t.type === 'TRANSFER' ? '' : isWork(t) ? 'work' : 'personal') },
        { header: 'amount_inr', value: (t) => rupees(t.amountPaise) },
        { header: 'amount_paise', value: (t) => t.amountPaise },
        { header: 'method', value: (t) => t.method },
        { header: 'account_last4', value: (t) => t.accountLast4 },
        { header: 'source', value: (t) => t.source },
        { header: 'ref_no', value: (t) => t.refNo },
        { header: 'note', value: (t) => t.note },
        {
          header: 'items',
          value: (t) => t.items.map((i) => `${i.name} x${i.quantity} @ ${rupees(i.unitPricePaise)}`).join('; '),
        },
      ],
      rows,
    );
  },

  async sessions(userId) {
    const rows = await prisma.consultation.findMany({ where: { userId }, include: { client: true }, orderBy: byDate });
    return toCsv(
      [
        { header: 'date_ist', value: (c) => istDateTime(c.date) },
        { header: 'client', value: (c) => c.client.name },
        { header: 'fee_inr', value: (c) => rupees(c.feePaise) },
        { header: 'fee_paise', value: (c) => c.feePaise },
        { header: 'tds_inr', value: (c) => rupees(c.tdsPaise) },
        { header: 'received_inr', value: (c) => rupees(c.feePaise - c.tdsPaise) },
        { header: 'status', value: (c) => c.status },
        { header: 'note', value: (c) => c.note },
      ],
      rows,
    );
  },

  async clients(userId) {
    const rows = await prisma.client.findMany({
      where: { userId },
      include: { consultations: { select: { feePaise: true, tdsPaise: true, status: true } } },
      orderBy: { name: 'asc' },
    });
    const sum = (list, status) => list.filter((c) => c.status === status).reduce((n, c) => n + c.feePaise, 0);
    return toCsv(
      [
        { header: 'name', value: (c) => c.name },
        { header: 'phone', value: (c) => c.phone },
        { header: 'note', value: (c) => c.note },
        { header: 'sessions', value: (c) => c.consultations.length },
        { header: 'paid_inr', value: (c) => rupees(sum(c.consultations, 'PAID')) },
        { header: 'unpaid_inr', value: (c) => rupees(sum(c.consultations, 'UNPAID')) },
        { header: 'tds_rate_pct', value: (c) => (c.tdsRateBp / 100).toFixed(2) },
        {
          header: 'tds_paid_inr',
          value: (c) => rupees(c.consultations.filter((s) => s.status === 'PAID').reduce((n, s) => n + s.tdsPaise, 0)),
        },
        { header: 'added_ist', value: (c) => istDateTime(c.createdAt) },
      ],
      rows,
    );
  },

  async invoices(userId) {
    return toCsv(
      [
        { header: 'number', value: (i) => i.number },
        { header: 'client', value: (i) => i.clientName },
        { header: 'issued_ist', value: (i) => istDateTime(i.issuedAt) },
        { header: 'due_ist', value: (i) => istDateTime(i.dueAt) },
        { header: 'status', value: (i) => i.status },
        { header: 'fee_inr', value: (i) => rupees(i.feePaise) },
        { header: 'tds_inr', value: (i) => rupees(i.tdsPaise) },
        { header: 'to_pay_inr', value: (i) => rupees(i.payPaise) },
        { header: 'to_pay_paise', value: (i) => i.payPaise },
        { header: 'sessions', value: (i) => i.lines.map((l) => istDayKey(new Date(l.date))).join('; ') },
      ],
      await listAllInvoices(userId),
    );
  },

  async bills(userId) {
    const rows = await prisma.bill.findMany({ where: { userId }, include: { category: true }, orderBy: { dueDate: 'asc' } });
    return toCsv(
      [
        { header: 'title', value: (b) => b.title },
        { header: 'amount_inr', value: (b) => rupees(b.amountPaise) },
        { header: 'amount_paise', value: (b) => b.amountPaise },
        { header: 'next_due_ist', value: (b) => istDateTime(b.dueDate) },
        { header: 'repeat', value: (b) => b.repeat },
        { header: 'subscription', value: (b) => (b.subscription ? 'yes' : 'no') },
        { header: 'stopped_ist', value: (b) => istDateTime(b.stoppedAt) },
        { header: 'category', value: (b) => b.category?.name },
        { header: 'method', value: (b) => b.method },
        { header: 'last_paid_ist', value: (b) => istDateTime(b.lastPaidAt) },
        { header: 'note', value: (b) => b.note },
      ],
      rows,
    );
  },

  async loans(userId) {
    const rows = await prisma.loan.findMany({ where: { userId }, include: { bill: true }, orderBy: { createdAt: 'asc' } });
    const left = (l) => (l.paid ? schedule(l)[l.paid - 1].left : l.amountPaise);
    return toCsv(
      [
        { header: 'name', value: (l) => l.name },
        { header: 'kind', value: (l) => l.kind },
        { header: 'amount_inr', value: (l) => rupees(l.amountPaise) },
        { header: 'rate_pct', value: (l) => (l.rateBp / 100).toFixed(2) },
        { header: 'emi_inr', value: (l) => rupees(l.emiPaise) },
        { header: 'emis', value: (l) => l.months },
        { header: 'emis_paid', value: (l) => l.paid },
        { header: 'left_inr', value: (l) => rupees(left(l)) },
        { header: 'next_due_ist', value: (l) => (l.paid < l.months ? istDateTime(l.bill.dueDate) : '') },
      ],
      rows,
    );
  },

  async trades(userId) {
    return toCsv(
      [
        { header: 'date_ist', value: (t) => istDateTime(t.date) },
        { header: 'name', value: (t) => t.name },
        { header: 'kind', value: (t) => t.kind },
        { header: 'side', value: (t) => t.side },
        { header: 'quantity', value: (t) => t.quantityMilli / 1000 },
        { header: 'price_inr', value: (t) => rupees(t.pricePaise) },
        { header: 'charges_inr', value: (t) => rupees(t.chargesPaise) },
        { header: 'amount_inr', value: (t) => rupees(t.amountPaise) },
        { header: 'booked_profit_inr', value: (t) => (t.bookedPaise === null ? '' : rupees(t.bookedPaise)) },
      ],
      (await getBook(userId)).trades,
    );
  },

  async tasks(userId) {
    const rows = await prisma.task.findMany({ where: { userId }, include: { client: true }, orderBy: { createdAt: 'desc' } });
    return toCsv(
      [
        { header: 'title', value: (t) => t.title },
        { header: 'client', value: (t) => t.client?.name },
        { header: 'due_ist', value: (t) => istDateTime(t.dueDate) },
        { header: 'done', value: (t) => t.done },
        { header: 'done_at_ist', value: (t) => istDateTime(t.doneAt) },
        { header: 'added_ist', value: (t) => istDateTime(t.createdAt) },
      ],
      rows,
    );
  },

  async categories(userId) {
    const rows = await prisma.category.findMany({ where: { userId }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
    return toCsv(
      [
        { header: 'name', value: (c) => c.name },
        { header: 'kind', value: (c) => c.kind },
        { header: 'side', value: (c) => (c.business ? 'work' : 'personal') },
        { header: 'merchant_keywords', value: (c) => c.rules.join('; ') },
      ],
      rows,
    );
  },

  async budgets(userId) {
    const rows = await prisma.budget.findMany({ where: { userId }, orderBy: { month: 'asc' } });
    return toCsv(
      [
        { header: 'month', value: (b) => b.month },
        { header: 'budget_inr', value: (b) => rupees(b.amountPaise) },
        { header: 'budget_paise', value: (b) => b.amountPaise },
        { header: 'one_off', value: (b) => b.oneOff },
      ],
      rows,
    );
  },

  async targets(userId) {
    const rows = await prisma.incomeTarget.findMany({ where: { userId }, orderBy: { month: 'asc' } });
    return toCsv(
      [
        { header: 'month', value: (t) => t.month },
        { header: 'keep_inr', value: (t) => rupees(t.keepPaise) },
        { header: 'keep_paise', value: (t) => t.keepPaise },
        { header: 'one_off', value: (t) => t.oneOff },
      ],
      rows,
    );
  },

  async 'planned-buys'(userId) {
    const rows = await prisma.plannedBuy.findMany({
      where: { userId },
      include: { setAsides: { select: { amountPaise: true } } },
      orderBy: [{ buyBy: 'asc' }, { createdAt: 'asc' }],
    });
    return toCsv(
      [
        { header: 'name', value: (b) => b.name },
        { header: 'price_inr', value: (b) => rupees(b.pricePaise) },
        { header: 'buy_by', value: (b) => b.buyBy },
        { header: 'saved_inr', value: (b) => rupees(b.setAsides.reduce((s, a) => s + a.amountPaise, 0)) },
        { header: 'bought_on', value: (b) => (b.boughtAt ? istDayKey(b.boughtAt) : '') },
        { header: 'paid_inr', value: (b) => (b.paidPaise === null ? '' : rupees(b.paidPaise)) },
      ],
      rows,
    );
  },

  async 'set-asides'(userId) {
    const rows = await prisma.setAside.findMany({
      where: { userId },
      include: { plannedBuy: { select: { name: true } } },
      orderBy: [{ month: 'asc' }, { createdAt: 'asc' }],
    });
    return toCsv(
      [
        { header: 'item', value: (s) => s.plannedBuy.name },
        { header: 'month', value: (s) => s.month },
        { header: 'amount_inr', value: (s) => rupees(s.amountPaise) },
      ],
      rows,
    );
  },
};

async function exportCsv(userId, dataset, now = new Date()) {
  const csv = await EXPORTS[dataset](userId);
  return { filename: `kym-${dataset}-${istDayKey(now)}.csv`, csv };
}

// PRD F12: delete the account and everything in it. Every table references User with
// ON DELETE CASCADE, so deleting the PostgreSQL row removes all user data first; then we
// delete the Clerk user (failures are logged anonymously without failing the deletion).
async function deleteAccount(userId, { email }, { clerkUsers } = {}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  if (isDemoEmail(user.email)) {
    throw new AppError('DEMO_READ_ONLY', 403, "The demo account can't be deleted.");
  }
  if (email !== user.email.toLowerCase()) {
    throw new AppError('VALIDATION_ERROR', 400, 'That is not your account email', [
      { field: 'email', message: 'Type your account email exactly' },
    ]);
  }
  await prisma.user.delete({ where: { id: user.id } });
  if (user.clerkUserId && clerkUsers) {
    try {
      await clerkUsers.deleteUser(user.clerkUserId);
    } catch (err) {
      log.error('clerk_delete_failed', { user: anonUserId(user.id), ...errorFields(err) });
    }
  }
}

module.exports = { exportCsv, deleteAccount };
