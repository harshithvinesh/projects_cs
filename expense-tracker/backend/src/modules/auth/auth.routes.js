const express = require('express');
const { validate } = require('../../middleware/validate');
const { protect } = require('../../middleware/auth');
const { registerBody, loginBody, googleBody, profileBody, passwordBody, preferencesBody } = require('./auth.schema');
const controller = require('./auth.controller');

function authRoutes(limiters) {
  const router = express.Router();
  router.post('/register', limiters.auth, validate({ body: registerBody }), controller.register);
  router.post('/login', limiters.auth, validate({ body: loginBody }), controller.login);
  router.post('/google', limiters.auth, validate({ body: googleBody }), controller.google);
  router.post('/logout', controller.logout);
  router.get('/me', protect, controller.me);
  router.patch('/profile', protect, validate({ body: profileBody }), controller.updateProfile);
  router.patch('/preferences', protect, validate({ body: preferencesBody }), controller.updatePreferences);
  router.post('/password', protect, limiters.auth, validate({ body: passwordBody }), controller.changePassword);
  return router;
}

module.exports = authRoutes;
