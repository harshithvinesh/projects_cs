const crypto = require('node:crypto');
const { log } = require('../lib/logger');
const { anonUserId } = require('../lib/anonId');

const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;

// Gives every request an ID (reusing a safe incoming X-Request-Id), sends it back in the
// X-Request-Id header, and writes one log line when the response finishes.
function requestId(req, res, next) {
  const incoming = req.get('X-Request-Id');
  req.id = incoming && SAFE_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.set('X-Request-Id', req.id);

  const path = req.originalUrl.split('?')[0]; // the query string can hold search terms
  if (path !== '/api/health') {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      log.info('request', {
        reqId: req.id,
        method: req.method,
        path,
        status: res.statusCode,
        ms: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10,
        user: req.user ? anonUserId(req.user.id) : undefined,
      });
    });
  }
  next();
}

module.exports = { requestId };
