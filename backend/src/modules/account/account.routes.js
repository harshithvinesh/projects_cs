const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const schema = require('./account.schema');
const controller = require('./account.controller');

// PRD F12: export your data, delete your account.
function accountRoutes(limiters) {
  const router = express.Router();
  router.use(protect);
  router.get('/export/:dataset', validate({ params: schema.exportParams }), controller.exportCsv);
  // Asks for the password, so it shares the login limit (10 a minute per IP).
  router.delete('/', limiters.auth, validate({ body: schema.deleteBody }), controller.remove);
  return router;
}

module.exports = accountRoutes;
