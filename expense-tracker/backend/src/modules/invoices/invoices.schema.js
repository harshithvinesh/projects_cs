const { z } = require('zod');
const { id, pageQuery } = require('../../lib/common');
const { MOODS } = require('../auth/auth.schema');

// 20 sessions is what fits on the one A4 page.
const createBody = z.object({
  clientId: id,
  sessionIds: z
    .array(id)
    .min(1, 'Pick at least one session')
    .max(20, 'An invoice can have at most 20 sessions')
    .refine((ids) => new Set(ids).size === ids.length, 'A session can only be on it once'),
  dueDays: z.union([z.literal(7), z.literal(15), z.literal(30)]),
  mood: z.enum(MOODS),
});

const listQuery = z.object({ clientId: id.optional(), ...pageQuery });

module.exports = { createBody, listQuery };
