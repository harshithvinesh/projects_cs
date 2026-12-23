const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./loans.schema');
const controller = require('./loans.controller');

// Paying an EMI is paying its bill: POST /bills/:id/pay and /unpay.
const router = express.Router();
router.use(protect);
router.get('/', controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.delete('/:id', validate({ params: idParams }), controller.remove);

module.exports = router;
