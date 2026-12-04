const AppError = require('../lib/AppError');
const { log, errorFields } = require('../lib/logger');
const { captureError } = require('../lib/sentry');

function send(res, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  res.status(status).json({ error });
}

function notFound(req, res) {
  send(res, 404, 'NOT_FOUND', 'Route not found');
}

// Express 5 forwards rejected promises from async handlers here automatically.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return send(res, err.status, err.code, err.message, err.details);
  }
  if (err.type === 'entity.parse.failed') {
    return send(res, 400, 'VALIDATION_ERROR', 'Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return send(res, 413, 'VALIDATION_ERROR', 'Request body is too large');
  }
  if (err.code === 'P2002') {
    return send(res, 409, 'CONFLICT', 'That record already exists');
  }

  // Only the error's type, code and stack are logged, never its message.
  log.error('unhandled', { reqId: req.id, ...errorFields(err) });
  captureError(err, { reqId: req.id, userId: req.user?.id });
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong', requestId: req.id } });
}

module.exports = { errorHandler, notFound };
