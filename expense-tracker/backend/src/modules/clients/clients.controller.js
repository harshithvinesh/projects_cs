const service = require('./clients.service');

const clients = {
  async list(req, res) {
    res.json({ data: await service.listClients(req.user.id) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createClient(req.user.id, req.valid.body) });
  },
  async update(req, res) {
    res.json({ data: await service.updateClient(req.user.id, req.valid.params.id, req.valid.body) });
  },
  async remove(req, res) {
    await service.removeClient(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
};

const consultations = {
  async list(req, res) {
    res.json(await service.listConsultations(req.user.id, req.valid.query));
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createConsultation(req.user.id, req.valid.body) });
  },
  async update(req, res) {
    res.json({
      data: await service.updateConsultation(req.user.id, req.valid.params.id, req.valid.body),
    });
  },
  async remove(req, res) {
    await service.removeConsultation(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
};

module.exports = { clients, consultations };
