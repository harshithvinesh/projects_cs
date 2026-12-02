// Legacy expense API — replaced by the transactions module next (docs/API.md).
const express = require('express');
const { z } = require('zod');
const {
  createExpense,
  getExpense,
  getExpenseSummary,
  deleteExpense,
  updateExpense,
} = require('../controllers/expenseController.js');
const { protect } = require('../src/middleware/auth.js');
const { validate } = require('../src/middleware/validate.js');

const expenseBody = z.object({
  title: z.string().trim().min(1).max(120),
  amount: z.coerce.number().positive().max(10_000_000),
  category: z.string().trim().min(1).max(40).optional(),
  date: z.coerce.date().optional(),
});
const idParams = z.object({ id: z.uuid() });

const router = express.Router();
router.use(protect);
router
  .route('/')
  .post(validate({ body: expenseBody }), createExpense)
  .get(getExpense);
router.route('/summary').get(getExpenseSummary);
router
  .route('/:id')
  .delete(validate({ params: idParams }), deleteExpense)
  .put(validate({ params: idParams, body: expenseBody.partial() }), updateExpense);

module.exports = router;
