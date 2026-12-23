const service = require('./loans.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listLoans(req.user.id) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createLoan(req.user.id, req.valid.body) });
  },
  async remove(req, res) {
    await service.removeLoan(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
};
