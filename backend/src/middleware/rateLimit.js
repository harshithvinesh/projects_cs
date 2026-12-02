const { rateLimit } = require('express-rate-limit');

function limiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Created per app instance so tests get fresh counters.
function createLimiters() {
  return {
    auth: limiter(60 * 1000, 10), // login/register: 10 per minute per IP
    general: limiter(15 * 60 * 1000, 300), // everything else: 300 per 15 min per IP
  };
}

module.exports = { createLimiters };
