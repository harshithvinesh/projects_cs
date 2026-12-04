const AppError = require('../lib/AppError');
const { log, errorFields } = require('../lib/logger');
const sentry = require('../lib/sentry');
const { reportOnce } = require('../lib/reportOnce');

// The database is unreachable or overloaded: every request fails the same way, so Sentry
// hears about it once per 5 minutes per server instead of once per request.
const DB_DOWN_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);
function isDbUnavailable(err) {
  return err?.name === 'PrismaClientInitializationError' || DB_DOWN_CODES.has(err?.errorCode) || DB_DOWN_CODES.has(err?.code);
}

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
  const report = () => sentry.captureError(err, { reqId: req.id, userId: req.user?.id });
  if (isDbUnavailable(err)) reportOnce('db-down-sentry', 300_000, report);
  else report();
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong', requestId: req.id } });
}

module.exports = { errorHandler, notFound };
