const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./bills.schema');
const controller = require('./bills.controller');

const router = express.Router();
router.use(protect);
router.get('/', controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.patch('/:id', validate({ params: idParams, body: schema.updateBody }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);
router.post('/:id/pay', validate({ params: idParams }), controller.pay);
router.post('/:id/unpay', validate({ params: idParams }), controller.unpay);

module.exports = router;
