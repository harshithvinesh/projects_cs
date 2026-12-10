const { z } = require('zod');
const { id } = require('../../lib/common');

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month like 2026-12');
const price = z.number().int().min(100).max(1_000_000_000);

const fields = {
  name: z.string().trim().min(1, 'Give it a name').max(60),
  pricePaise: price,
  buyBy: monthKey,
  categoryId: id.nullable().optional(),
};

const createBody = z.object(fields);
const updateBody = z
  .object(fields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
const setAsideBody = z.object({ amountPaise: price });
const boughtBody = z.object({ paidPaise: price });

module.exports = { createBody, updateBody, setAsideBody, boughtBody };
