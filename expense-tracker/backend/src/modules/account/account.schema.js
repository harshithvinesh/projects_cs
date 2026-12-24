const { z } = require('zod');

const DATASETS = ['transactions', 'sessions', 'clients', 'bills', 'tasks', 'categories', 'budgets', 'targets', 'planned-buys', 'set-asides', 'invoices', 'loans', 'trades'];

const exportParams = z.object({ dataset: z.enum(DATASETS, 'Unknown export') });

// The user types their account email to confirm account deletion.
const deleteBody = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Type your email to confirm').max(254),
});

module.exports = { DATASETS, exportParams, deleteBody };
