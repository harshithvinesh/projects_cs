const { z } = require('zod');
const { id } = require('../../lib/common');

const fields = {
  title: z.string().trim().min(1).max(120),
  clientId: id.nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
};

const createBody = z.object(fields);

const updateBody = z
  .object({ ...fields, done: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

const listQuery = z.object({ done: z.enum(['true', 'false', 'all']).default('all') });

module.exports = { createBody, updateBody, listQuery };
