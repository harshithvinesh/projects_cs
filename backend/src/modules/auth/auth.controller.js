const authService = require('./auth.service');
const { setAuthCookie, clearAuthCookie } = require('../../middleware/auth');

async function register(req, res) {
  const user = await authService.register(req.valid.body);
  res.status(201).json({ data: { user } });
}

// The token only travels in the httpOnly cookie — never in the response body.
async function login(req, res) {
  const { token, user } = await authService.login(req.valid.body);
  setAuthCookie(res, token);
  res.json({ data: { user } });
}

function logout(req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

async function me(req, res) {
  const user = await authService.getUser(req.user.id);
  res.json({ data: { user } });
}

module.exports = { register, login, logout, me };
