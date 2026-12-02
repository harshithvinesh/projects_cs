const express = require('express');
const { validate } = require('../../middleware/validate');
const { protect } = require('../../middleware/auth');
const { registerBody, loginBody } = require('./auth.schema');
const controller = require('./auth.controller');

function authRoutes(limiters) {
  const router = express.Router();
  router.post('/register', limiters.auth, validate({ body: registerBody }), controller.register);
  router.post('/login', limiters.auth, validate({ body: loginBody }), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', protect, controller.me);
  return router;
}

module.exports = authRoutes;
