const authService = require('./auth.service');

async function register(req, res) {
  const user = await authService.register(req.valid.body);
  res.status(201).json({ data: { user } });
}

async function login(req, res) {
  const result = await authService.login(req.valid.body);
  res.json({ data: result });
}

async function me(req, res) {
  const user = await authService.getUser(req.user.id);
  res.json({ data: { user } });
}

module.exports = { register, login, me };
