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
  status: status.default('UNPAID'),
  note: z.string().trim().max(500).optional(),
};

const createConsultationBody = z.object(consultationFields);
const updateConsultationBody = z
  .object({ ...consultationFields, status })
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');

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
