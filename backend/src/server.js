const env = require('./config/env'); // fails fast with a clear message if config is missing
const { createApp } = require('./app');

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`API running on port ${env.PORT} (${env.NODE_ENV})`);
});
