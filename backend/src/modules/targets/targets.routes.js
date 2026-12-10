const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const schema = require('./targets.schema');
const controller = require('./targets.controller');

const router = express.Router();
router.use(protect);
router.get('/', validate({ query: schema.listQuery }), controller.list);
router.put('/:month', validate({ params: schema.monthParams, body: schema.saveBody }), controller.save);
router.delete('/:month', validate({ params: schema.monthParams }), controller.clear);

module.exports = router;
