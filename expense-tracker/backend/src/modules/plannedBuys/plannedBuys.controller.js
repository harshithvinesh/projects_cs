const service = require('./plannedBuys.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listPlannedBuys(req.user.id) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createPlannedBuy(req.user, req.valid.body) });
  },
  async update(req, res) {
    res.json({ data: await service.updatePlannedBuy(req.user, req.valid.params.id, req.valid.body) });
  },
  async remove(req, res) {
    await service.removePlannedBuy(req.user, req.valid.params.id);
    res.status(204).end();
  },
  async setAside(req, res) {
    res.json({ data: await service.setAside(req.user, req.valid.params.id, req.valid.body) });
  },
  async undoSetAside(req, res) {
    res.json({ data: await service.undoSetAside(req.user, req.valid.params.id) });
  },
  async bought(req, res) {
    res.json({ data: await service.markBought(req.user, req.valid.params.id, req.valid.body) });
  },
  async undoBought(req, res) {
    res.json({ data: await service.undoBought(req.user, req.valid.params.id) });
  },
};
