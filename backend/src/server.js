const env = require('./config/env'); // fails fast with a clear message if config is missing
const { createApp } = require('./app');
const { log } = require('./lib/logger');

const app = createApp();

app.listen(env.PORT, () => {
  log.info('listening', { port: env.PORT, env: env.NODE_ENV });
});
