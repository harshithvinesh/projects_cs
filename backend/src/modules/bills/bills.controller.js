const service = require('./bills.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listBills(req.user.id) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createBill(req.user.id, req.valid.body) });
  },
  async update(req, res) {
    res.json({ data: await service.updateBill(req.user.id, req.valid.params.id, req.valid.body) });
  },
  async remove(req, res) {
    await service.removeBill(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
  async pay(req, res) {
    res.json({ data: await service.payBill(req.user.id, req.valid.params.id) });
  },
  async unpay(req, res) {
    res.json({ data: await service.unpayBill(req.user.id, req.valid.params.id) });
  },
};
