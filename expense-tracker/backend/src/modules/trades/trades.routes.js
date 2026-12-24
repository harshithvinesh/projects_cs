const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./trades.schema');
const controller = require('./trades.controller');

const router = express.Router();
router.use(protect);
router.get('/', controller.book);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.delete('/:id', validate({ params: idParams }), controller.remove);
router.patch('/holdings/:id', validate({ params: idParams, body: schema.priceBody }), controller.setPrice);

module.exports = router;
