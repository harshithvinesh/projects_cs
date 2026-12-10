const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./plannedBuys.schema');
const controller = require('./plannedBuys.controller');

const router = express.Router();
router.use(protect);
router.get('/', controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.patch('/:id', validate({ params: idParams, body: schema.updateBody }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);
router.put('/:id/set-aside', validate({ params: idParams, body: schema.setAsideBody }), controller.setAside);
router.delete('/:id/set-aside', validate({ params: idParams }), controller.undoSetAside);
router.post('/:id/bought', validate({ params: idParams, body: schema.boughtBody }), controller.bought);
router.delete('/:id/bought', validate({ params: idParams }), controller.undoBought);

module.exports = router;
