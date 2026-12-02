const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../lib/AppError');

// Requires "Authorization: Bearer <jwt>". Sets req.user = { id, userId, email }.
// (Moving the token to an httpOnly cookie happens with the frontend rework — see docs/ARCHITECTURE.md §6.)
function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('UNAUTHORIZED', 401, 'Not logged in'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const id = payload.sub || payload.userId; // userId: tokens issued before this change
    if (!id) throw new Error('token has no subject');
    // userId kept for the existing expense controller.
    req.user = { id, userId: id, email: payload.email };
    return next();
  } catch {
    return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
  }
}

module.exports = { protect };
