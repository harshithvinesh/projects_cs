const express = require('express');
const { validate } = require('../../middleware/validate');
const { protect } = require('../../middleware/auth');
const { demoBody, profileBody, preferencesBody } = require('./auth.schema');
const controller = require('./auth.controller');

function authRoutes(limiters) {
  const router = express.Router();
  router.post('/demo', limiters.auth, validate({ body: demoBody }), controller.demoLogin);
  router.post('/logout', controller.logout);
  router.get('/me', protect, controller.me);
  router.patch('/profile', protect, validate({ body: profileBody }), controller.updateProfile);
  router.patch('/preferences', protect, validate({ body: preferencesBody }), controller.updatePreferences);
  return router;
}

module.exports = authRoutes;
