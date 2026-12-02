const service = require('./transactions.service');

async function list(req, res) {
  res.json(await service.list(req.user.id, req.valid.query));
}

async function get(req, res) {
  res.json({ data: await service.get(req.user.id, req.valid.params.id) });
}

async function create(req, res) {
  res.status(201).json({ data: await service.create(req.user.id, req.valid.body) });
}

async function update(req, res) {
  res.json({ data: await service.update(req.user.id, req.valid.params.id, req.valid.body) });
}

async function remove(req, res) {
  await service.remove(req.user.id, req.valid.params.id);
  res.status(204).end();
}

module.exports = { list, get, create, update, remove };
