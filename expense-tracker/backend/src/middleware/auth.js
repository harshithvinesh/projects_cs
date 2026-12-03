const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../lib/AppError');

const COOKIE_NAME = 'token';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// httpOnly: page scripts can't read it (XSS can't steal it).
// SameSite=Lax: not sent on cross-site requests (CSRF protection).
// In production the frontend reaches the API through a Vercel /api rewrite, so it is same-site.
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
};

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_DAY_MS });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

function readCookie(req, name) {
  // (exported for the rate limiter, which counts per user when logged in)
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > -1 && part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

// Requires a valid login cookie. Sets req.user = { id, userId, email }.
function protect(req, res, next) {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return next(new AppError('UNAUTHORIZED', 401, 'Not logged in'));

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!payload.sub) throw new Error('token has no subject');
    // userId kept for the legacy expense controller.
    req.user = { id: payload.sub, userId: payload.sub, email: payload.email };
    return next();
  } catch {
    return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
  }
}

module.exports = { protect, setAuthCookie, clearAuthCookie, readCookie, COOKIE_NAME };
