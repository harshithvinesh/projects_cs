const env = require('./config/env'); // fails fast with a clear message if config is missing
const { initSentry } = require('./lib/sentry');
const { createApp } = require('./app');
const { log, errorFields } = require('./lib/logger');
const { startCleanup } = require('./lib/pgRateStore');
const { refreshDemo } = require('../prisma/seed');

initSentry(); // before the app, so crashes during startup are reported too
const app = createApp();
startCleanup();

// Before listening, so nobody opens a half-filled demo. A failure must not stop the server for everyone else.
refreshDemo()
  .catch((err) => log.error('demo_refresh_failed', errorFields(err)))
  .finally(() => {
    app.listen(env.PORT, () => {
      log.info('listening', { port: env.PORT, env: env.NODE_ENV });
    });
  });
