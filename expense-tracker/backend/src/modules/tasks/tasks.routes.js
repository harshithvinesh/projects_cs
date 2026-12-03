const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./tasks.schema');
const controller = require('./tasks.controller');

const router = express.Router();
router.use(protect);
router.get('/', validate({ query: schema.listQuery }), controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.patch('/:id', validate({ params: idParams, body: schema.updateBody }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);

module.exports = router;
