const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { createLimiters } = require('./middleware/rateLimit');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const authRoutes = require('./modules/auth/auth.routes');
const expenseRoutes = require('../routes/expenseRoutes');

// Builds the Express app without listening, so tests can use it directly.
function createApp() {
  const app = express();
  const limiters = createLimiters();

  app.set('trust proxy', 1); // Render/Vercel sit in front of the API
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin and server-to-server requests have no Origin header.
        if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ data: { ok: true } }));

  app.use('/api', limiters.general);
  app.use('/api/auth', authRoutes(limiters));
  app.use('/api/expenses', expenseRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
