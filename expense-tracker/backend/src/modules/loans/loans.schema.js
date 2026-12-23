const { z } = require('zod');
const { paise } = require('../../lib/common');

const createBody = z.object({
  name: z.string().trim().min(1, 'What is the loan for?').max(40),
  kind: z.enum(['LAPTOP', 'PHONE', 'BIKE', 'DEGREE', 'HOME', 'OTHER']),
  amountPaise: paise.min(100_000, 'A loan starts at ₹1,000'),
  rateBp: z.number().int().min(0).max(5000, 'Interest should be 0 to 50% a year'),
  months: z.number().int().min(1).max(360, 'Months should be 1 to 360'),
  emiPaise: paise.optional(), // the bank's own EMI, when it isn't the one the numbers give
  paid: z.number().int().min(0).default(0), // EMIs already paid before adding it here
  dueDate: z.coerce.date(), // the next EMI
});

module.exports = { createBody };
