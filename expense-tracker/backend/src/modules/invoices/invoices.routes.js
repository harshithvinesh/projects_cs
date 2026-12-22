const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./invoices.schema');
const controller = require('./invoices.controller');

const router = express.Router();
router.use(protect);
router.get('/', validate({ query: schema.listQuery }), controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.post('/:id/paid', validate({ params: idParams }), controller.markPaid);
router.delete('/:id/paid', validate({ params: idParams }), controller.undoPaid);
router.post('/:id/cancel', validate({ params: idParams }), controller.cancel);

module.exports = router;
