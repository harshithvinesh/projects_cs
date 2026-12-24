const crypto = require('node:crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { clerkMiddleware } = require('@clerk/express');
const { requestId } = require('./middleware/requestId');
const env = require('./config/env');
const { clerkClient } = require('./lib/clerk');
const { createLimiters } = require('./middleware/rateLimit');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const authRoutes = require('./modules/auth/auth.routes');
const transactionRoutes = require('./modules/transactions/transactions.routes');
const categoryRoutes = require('./modules/categories/categories.routes');
const { clientRoutes, consultationRoutes } = require('./modules/clients/clients.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const billRoutes = require('./modules/bills/bills.routes');
const loanRoutes = require('./modules/loans/loans.routes');
const tradeRoutes = require('./modules/trades/trades.routes');
const taskRoutes = require('./modules/tasks/tasks.routes');
const budgetRoutes = require('./modules/budgets/budgets.routes');
const targetRoutes = require('./modules/targets/targets.routes');
const plannedBuyRoutes = require('./modules/plannedBuys/plannedBuys.routes');
const invoiceRoutes = require('./modules/invoices/invoices.routes');
const accountRoutes = require('./modules/account/account.routes');
const expenseRoutes = require('../routes/expenseRoutes');

// Builds the Express app without listening, so tests can use it directly.
// Test-only hooks: `extraRoutes`, `limits`, and `clerk` ({ client, jwtKey }).
function createApp({ extraRoutes, limits, clerk } = {}) {
  const app = express();
  // Every production server shares one prefix so their counts add up; each test app gets its own.
  const ratePrefix = env.NODE_ENV === 'test' ? `rl-${crypto.randomUUID()}` : 'rl';
  app.locals.ratePrefix = ratePrefix;
  const limiters = createLimiters({ prefix: ratePrefix, ...limits });

  const clerkConfig = clerk || { client: clerkClient, jwtKey: env.CLERK_JWT_KEY };
  app.locals.clerkUsers = clerkConfig.client.users;

  // How many proxies sit in front of the API (Render's load balancer, plus Vercel's /api rewrite
  // in production), so req.ip is the visitor's real IP for rate limiting. See docs/DEPLOY.md.
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestId);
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
  // The profile photo arrives as a small data URL, so that one route gets a bigger body limit.
  app.use('/api/auth/profile', express.json({ limit: '300kb' }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ data: { ok: true } }));

  app.use(
    '/api',
    clerkMiddleware({
      clerkClient: clerkConfig.client,
      authorizedParties: env.corsOrigins,
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      ...(clerkConfig.jwtKey && { jwtKey: clerkConfig.jwtKey }),
    }),
  );
  app.use('/api', limiters.general);
  app.use('/api/auth', authRoutes(limiters));
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/clients', clientRoutes);
  app.use('/api/consultations', consultationRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/bills', billRoutes);
  app.use('/api/loans', loanRoutes);
  app.use('/api/trades', tradeRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/budgets', budgetRoutes);
  app.use('/api/income-targets', targetRoutes);
  app.use('/api/planned-buys', plannedBuyRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/account', accountRoutes(limiters));
  app.use('/api/expenses', expenseRoutes); // legacy, removed once the frontend switches

  if (extraRoutes) extraRoutes(app);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
