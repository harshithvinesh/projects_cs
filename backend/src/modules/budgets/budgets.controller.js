const service = require('./budgets.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listBudgets(req.user.id, req.valid.query) });
  },
  async save(req, res) {
    res.json({ data: await service.setBudget(req.user, req.valid.params.month, req.valid.body) });
  },
  async clear(req, res) {
    await service.clearBudget(req.user, req.valid.params.month);
    res.status(204).end();
  },
};
