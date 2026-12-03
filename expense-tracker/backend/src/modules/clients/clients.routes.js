const express = require('express');
const { protect } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { idParams } = require('../../lib/common');
const schema = require('./clients.schema');
const { clients, consultations } = require('./clients.controller');

const clientRoutes = express.Router();
clientRoutes.use(protect);
clientRoutes.get('/', clients.list);
clientRoutes.post('/', validate({ body: schema.createClientBody }), clients.create);
clientRoutes.patch('/:id', validate({ params: idParams, body: schema.updateClientBody }), clients.update);
clientRoutes.delete('/:id', validate({ params: idParams }), clients.remove);

const consultationRoutes = express.Router();
consultationRoutes.use(protect);
consultationRoutes.get('/', validate({ query: schema.listConsultationsQuery }), consultations.list);
consultationRoutes.post('/', validate({ body: schema.createConsultationBody }), consultations.create);
consultationRoutes.patch(
  '/:id',
  validate({ params: idParams, body: schema.updateConsultationBody }),
  consultations.update,
);
consultationRoutes.delete('/:id', validate({ params: idParams }), consultations.remove);

module.exports = { clientRoutes, consultationRoutes };
