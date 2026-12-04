const env = require('./config/env'); // fails fast with a clear message if config is missing
const { initSentry } = require('./lib/sentry');
const { createApp } = require('./app');
const { log } = require('./lib/logger');

initSentry(); // before the app, so crashes during startup are reported too
const app = createApp();

app.listen(env.PORT, () => {
  log.info('listening', { port: env.PORT, env: env.NODE_ENV });
});
