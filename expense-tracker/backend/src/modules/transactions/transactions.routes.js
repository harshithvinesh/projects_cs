const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const { createBody, updateBody, listQuery } = require('./transactions.schema');
const controller = require('./transactions.controller');

const router = express.Router();
router.use(protect);

router.get('/', validate({ query: listQuery }), controller.list);
router.post('/', validate({ body: createBody }), controller.create);
router.get('/:id', validate({ params: idParams }), controller.get);
router.patch('/:id', validate({ params: idParams, body: updateBody }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);

module.exports = router;
