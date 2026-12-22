const service = require('./invoices.service');

module.exports = {
  async list(req, res) {
    res.json(await service.listInvoices(req.user.id, req.valid.query));
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createInvoice(req.user.id, req.valid.body) });
  },
  async markPaid(req, res) {
    res.json({ data: await service.setPaid(req.user.id, req.valid.params.id, 'PAID') });
  },
  async undoPaid(req, res) {
    res.json({ data: await service.setPaid(req.user.id, req.valid.params.id, 'UNPAID') });
  },
  async cancel(req, res) {
    res.json({ data: await service.cancelInvoice(req.user.id, req.valid.params.id) });
  },
};
