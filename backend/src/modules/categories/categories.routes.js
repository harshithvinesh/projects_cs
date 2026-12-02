const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const { createBody, updateBody, deleteQuery } = require('./categories.schema');
const controller = require('./categories.controller');

const router = express.Router();
router.use(protect);

router.get('/', controller.list);
router.post('/', validate({ body: createBody }), controller.create);
router.patch('/:id', validate({ params: idParams, body: updateBody }), controller.update);
router.delete('/:id', validate({ params: idParams, query: deleteQuery }), controller.remove);

module.exports = router;
