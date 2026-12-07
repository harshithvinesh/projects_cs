const authService = require('./auth.service');
const { setAuthCookie, clearAuthCookie } = require('../../middleware/auth');

// Demo account only: sets the httpOnly cookie for the shared read-only demo user.
async function demoLogin(req, res) {
  const { token, user } = await authService.demoLogin();
  setAuthCookie(res, token);
  res.json({ data: { user } });
}

async function updateProfile(req, res) {
  res.json({ data: { user: await authService.updateProfile(req.user.id, req.valid.body) } });
}

async function updatePreferences(req, res) {
  const user = await authService.updatePreferences(req.user.id, req.valid.body);
  res.json({ data: { user } });
}

function logout(req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

async function me(req, res) {
  const user = await authService.getUser(req.user.id, req.app.locals.clerkUsers);
  res.json({ data: { user } });
}

module.exports = { demoLogin, logout, me, updateProfile, updatePreferences };
