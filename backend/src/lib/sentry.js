// Error tracking. Switched on only when SENTRY_DSN is set, so local runs, Docker and tests
// never send anything. Every event passes through scrubEvent first.
const Sentry = require('@sentry/node');
const env = require('../config/env');
const { scrubEvent } = require('./scrub');
const { anonUserId } = require('./anonId');

let enabled = false;

function initSentry() {
  if (!env.SENTRY_DSN) return false;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    release: process.env.RENDER_GIT_COMMIT,
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
    // A crash is reported, then the process exits and Render restarts it.
    integrations: [Sentry.onUnhandledRejectionIntegration({ mode: 'strict' })],
  });
  enabled = true;
  return true;
}

// Unexpected errors only (the 500 path); AppErrors and 4xx never come here.
function captureError(err, { reqId, userId } = {}) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    if (reqId) scope.setTag('requestId', reqId);
    if (err?.code !== undefined) scope.setTag('errCode', String(err.code));
    if (userId) scope.setUser({ id: anonUserId(userId) });
    Sentry.captureException(err);
  });
}

module.exports = { initSentry, captureError };
