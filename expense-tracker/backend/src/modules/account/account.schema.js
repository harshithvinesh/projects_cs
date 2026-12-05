const { z } = require('zod');

const DATASETS = ['transactions', 'sessions', 'clients', 'bills', 'tasks', 'categories', 'budgets'];

const exportParams = z.object({ dataset: z.enum(DATASETS, 'Unknown export') });

// The user types their email to confirm; accounts with a password must also enter it.
const deleteBody = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Type your email to confirm').max(254),
  password: z.string().min(1).max(72).optional(),
});

module.exports = { DATASETS, exportParams, deleteBody };
