const { z } = require('zod');
const AppError = require('./AppError');

// --- shared zod pieces ---
const id = z.uuid('Invalid id');
const idParams = z.object({ id });
// PostgreSQL integer (int4) limit; ₹2 crore per transaction is plenty.
const paise = z.coerce.number().int('Amount must be whole paise').positive().max(2_000_000_000);
const pageQuery = {
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: id.optional(),
};

// Fetch a record only if it belongs to the user; otherwise 404 (never reveal it exists).
async function findOwned(delegate, userId, recordId, options = {}) {
  const record = await delegate.findFirst({ where: { id: recordId, userId }, ...options });
  if (!record) throw new AppError('NOT_FOUND', 404, 'Not found');
  return record;
}

// Prisma cursor pagination: ask for one extra row to know if there's a next page.
function pageArgs({ limit, cursor }) {
  return {
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

function pageResult(rows, limit) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return { data, meta: { nextCursor: hasMore ? data[data.length - 1].id : null } };
}

module.exports = { id, idParams, paise, pageQuery, findOwned, pageArgs, pageResult };
