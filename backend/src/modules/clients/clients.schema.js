const { z } = require('zod');
const { id, paise, pageQuery } = require('../../lib/common');

const clientFields = {
  name: z.string().trim().min(1).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid phone number')
    .optional(),
  note: z.string().trim().max(500).optional(),
  // TDS the client deducts, in basis points: 1000 = 10% (194J), 0 for individuals who don't deduct.
  tdsRateBp: z.coerce.number().int('Rate must be whole basis points').min(0).max(5000, 'TDS rate can be at most 50%').optional(),
};

const createClientBody = z.object(clientFields);
const updateClientBody = z
  .object(clientFields)
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');

const status = z.enum(['UNPAID', 'PAID', 'CANCELLED']);

const consultationFields = {
  clientId: id,
  date: z.coerce.date(),
  feePaise: paise,
  // Left out on create → filled from the client's rate. Never more than the fee.
  tdsPaise: z.coerce.number().int('Amount must be whole paise').min(0).max(2_000_000_000).optional(),
  status: status.default('UNPAID'),
  note: z.string().trim().max(500).optional(),
};

const tdsWithinFee = [
  (b) => b.tdsPaise === undefined || b.feePaise === undefined || b.tdsPaise <= b.feePaise,
  { message: "TDS can't be more than the fee", path: ['tdsPaise'] },
];

const createConsultationBody = z.object(consultationFields).refine(...tdsWithinFee);
const updateConsultationBody = z
  .object({ ...consultationFields, status })
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update')
  .refine(...tdsWithinFee);

const listConsultationsQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  clientId: id.optional(),
  status: status.optional(),
  ...pageQuery,
});

module.exports = {
  createClientBody,
  updateClientBody,
  createConsultationBody,
  updateConsultationBody,
  listConsultationsQuery,
};
