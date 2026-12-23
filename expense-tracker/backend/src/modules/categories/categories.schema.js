const { z } = require('zod');

const fields = {
  name: z.string().trim().min(1).max(40),
  kind: z.enum(['INCOME', 'EXPENSE']),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #FF7A1A')
    .optional(),
  business: z.boolean().optional(), // F16
  icon: z.string().trim().max(40).optional(),
  // Merchant keywords, stored upper-case for matching against bank text.
  rules: z
    .array(z.string().trim().min(2).max(40).transform((s) => s.toUpperCase()))
    .max(30)
    .optional(),
};

const createBody = z.object(fields);
const updateBody = z
  .object(fields)
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');
const deleteQuery = z.object({
  confirm: z.literal('true', { error: 'Add ?confirm=true — transactions in this category become uncategorized' }),
});

module.exports = { createBody, updateBody, deleteQuery };
