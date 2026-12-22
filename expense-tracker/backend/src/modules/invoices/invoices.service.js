const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned, pageArgs, pageResult } = require('../../lib/common');
const { currentFyStart } = require('../../lib/dates');
const { syncIncome } = require('../clients/clients.service');

const DAY_MS = 86_400_000;
const newestFirst = [{ issuedAt: 'desc' }, { id: 'desc' }];
const withSessions = { consultations: { select: { status: true, transaction: { select: { createdAt: true } } } } };

// "2026-27/001"
const numberOf = ({ fy, seq }) => `${fy}-${String((fy + 1) % 100).padStart(2, '0')}/${String(seq).padStart(3, '0')}`;

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

function present({ consultations, fy, seq, cancelledAt, ...invoice }) {
  const paid = !cancelledAt && consultations.length > 0 && consultations.every((c) => c.status === 'PAID');
  const feePaise = sum(invoice.lines, 'feePaise');
  const tdsPaise = sum(invoice.lines, 'tdsPaise');
  // Marking a session paid creates its income, so the newest one is when the invoice was settled.
  const paidTimes = consultations.map((c) => c.transaction?.createdAt).filter(Boolean);
  return {
    ...invoice,
    number: numberOf({ fy, seq }),
    status: cancelledAt ? 'CANCELLED' : paid ? 'PAID' : 'SENT',
    paidAt: paid && paidTimes.length ? new Date(Math.max(...paidTimes)) : null,
    feePaise,
    tdsPaise,
    payPaise: feePaise - tdsPaise,
  };
}

async function listInvoices(userId, { clientId, limit, cursor }) {
  const rows = await prisma.invoice.findMany({
    where: { userId, ...(clientId && { clientId }) },
    include: withSessions,
    orderBy: newestFirst,
    ...pageArgs({ limit, cursor }),
  });
  const { data, meta } = pageResult(rows, limit);
  return { data: data.map(present), meta };
}

// Everything, for the CSV export.
async function listAll(userId) {
  return (await prisma.invoice.findMany({ where: { userId }, include: withSessions, orderBy: newestFirst })).map(present);
}

async function createInvoice(userId, { clientId, sessionIds, dueDays, mood }, now = new Date()) {
  const client = await findOwned(prisma.client, userId, clientId);
  return prisma.$transaction(async (tx) => {
    // One invoice at a time per person: no gaps or repeats in the numbers, no session on two invoices.
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user.upiId) throw new AppError('NO_UPI', 400, 'Add your UPI ID first, so your client can pay you.');

    const sessions = await tx.consultation.findMany({
      where: { id: { in: sessionIds }, userId, clientId, status: 'UNPAID', invoiceId: null },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    if (sessions.length !== sessionIds.length) {
      throw new AppError('SESSION_NOT_BILLABLE', 409, 'One of these sessions is already paid or on another invoice. Refresh and try again.');
    }
    if (sum(sessions, 'feePaise') <= sum(sessions, 'tdsPaise')) {
      throw new AppError('NOTHING_TO_PAY', 400, 'There is nothing left to pay on these sessions after TDS.');
    }

    const fy = currentFyStart(now);
    const last = await tx.invoice.aggregate({ where: { userId, fy }, _max: { seq: true } });
    const invoice = await tx.invoice.create({
      data: {
        userId,
        clientId,
        fy,
        seq: (last._max.seq ?? 0) + 1,
        issuedAt: now,
        dueAt: new Date(now.getTime() + dueDays * DAY_MS),
        fromName: user.name || user.username,
        clientName: client.name,
        upiId: user.upiId,
        mood,
        lines: sessions.map(({ date, feePaise, tdsPaise }) => ({ date: date.toISOString(), feePaise, tdsPaise })),
        consultations: { connect: sessions.map(({ id }) => ({ id })) },
      },
      include: withSessions,
    });
    return present(invoice);
  });
}

// Marks every session on the invoice paid or unpaid; each one's income follows (clients.service).
async function setPaid(userId, invoiceId, status) {
  const invoice = await findOwned(prisma.invoice, userId, invoiceId, { include: { client: { select: { name: true } } } });
  if (invoice.cancelledAt) throw new AppError('INVOICE_CANCELLED', 409, 'This invoice was cancelled.');
  return prisma.$transaction(async (tx) => {
    const sessions = await tx.consultation.findMany({ where: { userId, invoiceId, status: { not: status } }, select: { id: true } });
    for (const { id } of sessions) {
      const session = await tx.consultation.update({ where: { id }, data: { status } });
      await syncIncome(tx, session, invoice.client.name);
    }
    return present(await tx.invoice.findUnique({ where: { id: invoiceId }, include: withSessions }));
  });
}

// Its sessions can go on a new invoice; the page and its number stay.
async function cancelInvoice(userId, invoiceId) {
  const invoice = await findOwned(prisma.invoice, userId, invoiceId, { include: withSessions });
  if (invoice.cancelledAt) return present(invoice);
  if (invoice.consultations.some((c) => c.status === 'PAID')) {
    throw new AppError('INVOICE_PAID', 409, 'A session on this invoice is already paid. Undo that first.');
  }
  const cancelled = await prisma.invoice.update({
    where: { id: invoiceId },
    data: { cancelledAt: new Date(), consultations: { set: [] } },
    include: withSessions,
  });
  return present(cancelled);
}

module.exports = { listInvoices, listAll, createInvoice, setPaid, cancelInvoice };
