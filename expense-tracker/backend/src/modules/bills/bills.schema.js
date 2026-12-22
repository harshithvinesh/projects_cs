const { z } = require('zod');
const { id, paise } = require('../../lib/common');

const repeat = z.enum(['NONE', 'MONTHLY', 'YEARLY']);
const method = z.enum(['UPI', 'CARD', 'CASH', 'NETBANKING', 'OTHER']);

const fields = {
  title: z.string().trim().min(1).max(80),
  amountPaise: paise,
  dueDate: z.coerce.date(),
  repeat,
  subscription: z.boolean(),
  categoryId: id.nullable().optional(),
  method: method.nullable().optional(),
  note: z.string().trim().max(500).optional(),
};

const createBody = z.object({ ...fields, repeat: repeat.default('MONTHLY'), subscription: z.boolean().default(false) });

const updateBody = z
  .object({ ...fields, stopped: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

module.exports = { createBody, updateBody };
