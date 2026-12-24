const service = require('./trades.service');

module.exports = {
  async book(req, res) {
    res.json({ data: await service.getBook(req.user.id) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createTrade(req.user.id, req.valid.body) });
  },
  async setPrice(req, res) {
    res.json({ data: await service.setPrice(req.user.id, req.valid.params.id, req.valid.body.pricePaise) });
  },
  async remove(req, res) {
    await service.removeTrade(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
};
