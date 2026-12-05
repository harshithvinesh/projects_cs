const { z } = require('zod');

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month like 2026-12');

const monthParams = z.object({ month: monthKey });

const saveBody = z.object({
  amountPaise: z.number().int().min(100).max(1_000_000_000),
  oneOff: z.boolean(),
});

const listQuery = z.object({ from: monthKey.optional(), to: monthKey.optional() });

module.exports = { monthParams, saveBody, listQuery };
