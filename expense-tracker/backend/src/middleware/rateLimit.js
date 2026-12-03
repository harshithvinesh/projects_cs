const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { readCookie, COOKIE_NAME } = require('./auth');

function limiter(windowMs, limit, keyGenerator) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Logged in → count per user (one account can't spread load over many IPs, and people
// sharing an office Wi-Fi don't share a limit). Otherwise → per IP.
function userOrIp(req) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    try {
      const { sub } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
      if (sub) return `user:${sub}`;
    } catch {
      // invalid or expired cookie: fall through to the IP
    }
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
}

// Created per app instance so tests get fresh counters.
function createLimiters() {
  return {
    auth: limiter(60 * 1000, 10), // login/register/google/password: 10 per minute per IP
    general: limiter(15 * 60 * 1000, 300, userOrIp), // everything else: 300 per 15 min per user (or IP)
  };
}

module.exports = { createLimiters, userOrIp };
