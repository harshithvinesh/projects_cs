const express = require('express');
const { z } = require('zod');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const service = require('./dashboard.service');
const { layoutBody } = require('./dashboard.schema');
const { currentFyStart } = require('../../lib/dates');

const summaryQuery = z
  .object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() })
  .refine((q) => Boolean(q.from) === Boolean(q.to), 'Send both "from" and "to", or neither')
  .refine((q) => !q.from || q.from < q.to, '"from" must be before "to"');
const trendQuery = z.object({ months: z.coerce.number().int().min(1).max(24).default(12) });
const categoriesQuery = summaryQuery.and(z.object({ limit: z.coerce.number().int().min(1).max(10).default(5) }));
// TDS totals need an explicit range (the Overview sends the current financial year).
const tdsQuery = summaryQuery.and(z.object({ from: z.coerce.date(), to: z.coerce.date() }));
// A financial year by its April start year; not one that hasn't started yet.
const yearQuery = z
  .object({ fy: z.coerce.number().int().min(2000).optional() })
  .refine((q) => q.fy === undefined || q.fy <= currentFyStart(), 'That financial year has not started yet');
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

router.get('/categories', validate({ query: categoriesQuery }), async (req, res) => {
  res.json({ data: await service.topCategories(req.user.id, req.valid.query) });
});

// Work vs personal (F16): profit, and spending per category and side.
router.get('/work', validate({ query: summaryQuery }), async (req, res) => {
  res.json({ data: await service.workOverview(req.user.id, req.valid.query) });
});

router.get('/tds', validate({ query: tdsQuery }), async (req, res) => {
  res.json({ data: await service.tdsTotals(req.user.id, req.valid.query) });
});

// The Target card: always this month. keepPaise previews an unsaved target.
const targetQuery = z.object({ keepPaise: z.coerce.number().int().min(100).max(1_000_000_000).optional() });
router.get('/target', validate({ query: targetQuery }), async (req, res) => {
  res.json({ data: await service.targetOverview(req.user.id, req.valid.query) });
});

// One whole financial year, for the Analytics page.
router.get('/year', validate({ query: yearQuery }), async (req, res) => {
  res.json({ data: await service.yearOverview(req.user.id, { fy: req.valid.query.fy ?? currentFyStart() }) });
});

// Each account's Overview layout.
router.get('/layout', async (req, res) => {
  res.json({ data: await service.getLayout(req.user.id) });
});
router.put('/layout', validate({ body: layoutBody }), async (req, res) => {
  res.json({ data: await service.saveLayout(req.user, req.valid.body) });
});
router.delete('/layout', async (req, res) => {
  await service.resetLayout(req.user);
  res.status(204).end();
});

module.exports = router;
