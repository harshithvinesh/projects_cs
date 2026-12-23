const prisma = require('../../config/prisma');
const AppError = require('../../lib/AppError');
const { findOwned } = require('../../lib/common');
const { emiFor, schedule } = require('../../lib/loan');
const { createBill, present: presentBill } = require('../bills/bills.service');

// F32 loans. A loan owns one monthly bill, its EMI: paying or undoing that bill (bills.service.js) moves
// `paid`, so You pay, the budget and the late-bill weather all work as for any bill. See docs/DATABASE.md (Loan).

const EMI_SLACK = 0.05; // how far the bank's EMI may be from ours before a number must be wrong

const present = (loan) => ({ ...loan, bill: presentBill(loan.bill) });

const wrong = (field, message) => new AppError('VALIDATION_ERROR', 400, message, [{ field, message }]);

async function listLoans(userId) {
  const rows = await prisma.loan.findMany({
    where: { userId },
    include: { bill: { include: { loan: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return rows.map(present);
}

async function createLoan(userId, { dueDate, ...data }) {
  const usual = emiFor(data.amountPaise, data.rateBp, data.months);
  const emiPaise = data.emiPaise ?? usual;
  if (Math.abs(emiPaise / usual - 1) > EMI_SLACK) {
    throw wrong('emiPaise', `That's far from the ₹${(usual / 100).toLocaleString('en-IN')} these numbers give. Check the rate and months.`);
  }
  const rows = schedule({ ...data, emiPaise });
  if (rows[0].left >= data.amountPaise) throw wrong('months', "That EMI doesn't even cover the interest. Try fewer months.");
  if (data.paid >= rows.length) throw wrong('paid', `EMIs already paid should be less than ${rows.length}`);

  return prisma.$transaction(async (tx) => {
    const bill = await createBill(userId, { title: `${data.name} EMI`, amountPaise: rows[data.paid].pay, dueDate, repeat: 'MONTHLY' }, tx);
    const loan = await tx.loan.create({ data: { ...data, emiPaise, months: rows.length, userId, billId: bill.id } });
    return present({ ...loan, bill });
  });
}

async function removeLoan(userId, loanId) {
  const loan = await findOwned(prisma.loan, userId, loanId);
  // The loan goes with its bill (cascade). Money already paid stays recorded as expenses.
  await prisma.bill.delete({ where: { id: loan.billId } });
}

module.exports = { listLoans, createLoan, removeLoan };
