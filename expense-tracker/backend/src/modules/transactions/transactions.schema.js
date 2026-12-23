const { z } = require('zod');
const { id, paise, pageQuery } = require('../../lib/common');

const type = z.enum(['INCOME', 'EXPENSE', 'TRANSFER']);
const method = z.enum(['UPI', 'CARD', 'CASH', 'NETBANKING', 'OTHER']);

const item = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.coerce.number().int().min(1).max(10_000).default(1),
  unitPricePaise: paise,
  categoryId: id.optional(),
});

const editable = {
  type,
  amountPaise: paise,
  date: z.coerce.date(),
  title: z.string().trim().min(1).max(120),
  categoryId: id.nullable().optional(),
  merchant: z.string().trim().max(120).optional(),
  method: method.optional(),
  note: z.string().trim().max(500).optional(),
  business: z.boolean().nullable().optional(), // F16: null = its category's side
};

const createBody = z.object({
  ...editable,
  items: z.array(item).max(50).optional(),
});

const updateBody = z
  .object(editable)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

const listQuery = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    type: type.optional(),
    categoryId: id.optional(),
    q: z.string().trim().max(80).optional(),
    ...pageQuery,
  })
  .refine((q) => !q.from || !q.to || q.from < q.to, { message: '"from" must be before "to"', path: ['from'] });

module.exports = { createBody, updateBody, listQuery };
