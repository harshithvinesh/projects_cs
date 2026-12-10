const service = require('./targets.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listTargets(req.user.id, req.valid.query) });
  },
  async save(req, res) {
    res.json({ data: await service.setTarget(req.user, req.valid.params.month, req.valid.body) });
  },
  async clear(req, res) {
    await service.clearTarget(req.user, req.valid.params.month);
    res.status(204).end();
  },
};
