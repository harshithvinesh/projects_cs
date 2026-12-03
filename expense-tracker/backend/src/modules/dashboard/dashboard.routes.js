const express = require('express');
const { z } = require('zod');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const service = require('./dashboard.service');

const summaryQuery = z
  .object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() })
  .refine((q) => Boolean(q.from) === Boolean(q.to), 'Send both "from" and "to", or neither')
  .refine((q) => !q.from || q.from < q.to, '"from" must be before "to"');
const trendQuery = z.object({ months: z.coerce.number().int().min(1).max(24).default(12) });
const recentQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) });

const router = express.Router();
router.use(protect);

router.get('/summary', validate({ query: summaryQuery }), async (req, res) => {
  res.json({ data: await service.summary(req.user.id, req.valid.query) });
});
router.get('/trend', validate({ query: trendQuery }), async (req, res) => {
  res.json({ data: await service.trend(req.user.id, req.valid.query) });
});
router.get('/latest-purchase', async (req, res) => {
  res.json({ data: await service.latestPurchase(req.user.id) });
});
router.get('/recent-purchases', validate({ query: recentQuery }), async (req, res) => {
  res.json({ data: await service.recentPurchases(req.user.id, req.valid.query) });
});

module.exports = router;
