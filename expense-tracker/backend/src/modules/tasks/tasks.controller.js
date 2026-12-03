const service = require('./tasks.service');

module.exports = {
  async list(req, res) {
    res.json({ data: await service.listTasks(req.user.id, req.valid.query) });
  },
  async create(req, res) {
    res.status(201).json({ data: await service.createTask(req.user.id, req.valid.body) });
  },
  async update(req, res) {
    res.json({ data: await service.updateTask(req.user.id, req.valid.params.id, req.valid.body) });
  },
  async remove(req, res) {
    await service.removeTask(req.user.id, req.valid.params.id);
    res.status(204).end();
  },
};
