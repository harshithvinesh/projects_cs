const prisma = require('../../config/prisma');
const { findOwned, pageArgs, pageResult } = require('../../lib/common');
const AppError = require('../../lib/AppError');

// TDS a client at `rateBp` (1000 = 10%) deducts from a fee, to the nearest paisa.
const tdsFor = (feePaise, rateBp) => Math.round((feePaise * rateBp) / 10000);

// ---------- clients ----------

function listClients(userId) {
  return prisma.client.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
    include: { _count: { select: { consultations: true } } },
  });
}

function createClient(userId, data) {
  return prisma.client.create({ data: { ...data, userId } }); // duplicate name → 409
}

async function updateClient(userId, clientId, data) {
  await findOwned(prisma.client, userId, clientId);
  return prisma.client.update({ where: { id: clientId }, data });
}

async function removeClient(userId, clientId) {
  await findOwned(prisma.client, userId, clientId);
  if (await prisma.invoice.count({ where: { userId, clientId } })) {
    throw new AppError('HAS_INVOICES', 409, "This client has invoices, so they can't be deleted.");
  }
  // Consultations go with the client; income already received stays as transactions.
  await prisma.client.delete({ where: { id: clientId } });
}

// ---------- consultations ----------

const withClient = { client: { select: { id: true, name: true } } };

// Keep the linked income transaction in step with the consultation:
// PAID → income exists for what you received (fee − TDS) on the same date; anything else → no income.
async function syncIncome(tx, consultation, clientName) {
  const { id, userId, status, feePaise, tdsPaise, date, transactionId } = consultation;
  const receivedPaise = feePaise - tdsPaise;

  if (status === 'PAID') {
    const consulting = await tx.category.findFirst({ where: { userId, name: 'Consulting' } });
    const income = await tx.transaction.upsert({
      where: { userId_fingerprint: { userId, fingerprint: `consultation:${id}` } },
      create: {
        userId,
        type: 'INCOME',
        amountPaise: receivedPaise,
        date,
        title: `Consultation – ${clientName}`,
        categoryId: consulting?.id,
        source: 'MANUAL',
        fingerprint: `consultation:${id}`,
      },
      update: { amountPaise: receivedPaise, date, title: `Consultation – ${clientName}` },
    });
    if (income.id !== transactionId) {
      return tx.consultation.update({ where: { id }, data: { transactionId: income.id }, include: withClient });
    }
  } else if (transactionId) {
    await tx.transaction.deleteMany({ where: { id: transactionId, userId } });
    return tx.consultation.update({ where: { id }, data: { transactionId: null }, include: withClient });
  }
  return tx.consultation.findUnique({ where: { id }, include: withClient });
}

async function listConsultations(userId, { from, to, clientId, status, limit, cursor }) {
  const where = { userId };
  if (clientId) where.clientId = clientId;
  if (status) where.status = status;
  if (from || to) where.date = { ...(from && { gte: from }), ...(to && { lt: to }) };
  const rows = await prisma.consultation.findMany({
    where,
    include: withClient,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    ...pageArgs({ limit, cursor }),
  });
  return pageResult(rows, limit);
}

async function createConsultation(userId, data) {
  const client = await findOwned(prisma.client, userId, data.clientId);
  const tdsPaise = data.tdsPaise ?? tdsFor(data.feePaise, client.tdsRateBp);
  return prisma.$transaction(async (tx) => {
    const consultation = await tx.consultation.create({ data: { ...data, tdsPaise, userId } });
    return syncIncome(tx, consultation, client.name);
  });
}

// A sent invoice has to keep matching its sessions, so what it says is locked until it's cancelled.
function assertNotOnInvoice(consultation) {
  if (consultation.invoiceId) throw new AppError('ON_INVOICE', 409, 'This session is on an invoice. Cancel the invoice first.');
}

async function updateConsultation(userId, consultationId, data) {
  const existing = await findOwned(prisma.consultation, userId, consultationId);
  const changesBill = ['clientId', 'date', 'feePaise', 'tdsPaise'].some((k) => data[k] !== undefined);
  if (changesBill || data.status === 'CANCELLED') assertNotOnInvoice(existing);
  // Moving it to another client is only allowed if that client is also the caller's.
  const client = await findOwned(prisma.client, userId, data.clientId ?? existing.clientId);
  // TDS is never recalculated on edit; a lower fee that would leave it above the fee is refused.
  if ((data.tdsPaise ?? existing.tdsPaise) > (data.feePaise ?? existing.feePaise)) {
    throw new AppError('TDS_TOO_HIGH', 400, "TDS can't be more than the fee");
  }
  return prisma.$transaction(async (tx) => {
    const consultation = await tx.consultation.update({ where: { id: consultationId }, data });
    return syncIncome(tx, consultation, client.name);
  });
}

async function removeConsultation(userId, consultationId) {
  const consultation = await findOwned(prisma.consultation, userId, consultationId);
  assertNotOnInvoice(consultation);
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId, fingerprint: `consultation:${consultation.id}` } }),
    prisma.consultation.delete({ where: { id: consultationId } }),
  ]);
}

module.exports = {
  syncIncome,
  listClients,
  createClient,
  updateClient,
  removeClient,
  listConsultations,
  createConsultation,
  updateConsultation,
  removeConsultation,
};
