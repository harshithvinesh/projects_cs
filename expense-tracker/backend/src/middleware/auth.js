const jwt = require('jsonwebtoken');
const { getAuth } = require('@clerk/express');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../lib/AppError');
const { isDemoEmail } = require('../lib/demo');
const { resolveClerkUser } = require('../modules/auth/auth.service');

const COOKIE_NAME = 'token';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Used only for the shared demo account's session cookie (Option A).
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

// Requires a valid Clerk session (or the demo-only httpOnly cookie). Sets req.user = { id, userId, email, clerkUserId }.
async function protect(req, res, next) {
  try {
    const auth = getAuth(req);
    if (auth?.userId) {
      const user = await resolveClerkUser(auth.userId, req.app.locals.clerkUsers);
      req.user = { id: user.id, userId: user.id, email: user.email, clerkUserId: auth.userId };
      return next();
    }

    // If a Clerk credential (Bearer header or __session cookie) was sent but did not verify, reject immediately.
    if (req.headers.authorization || readCookie(req, '__session')) {
      return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
    }

    const demoToken = readCookie(req, COOKIE_NAME);
    if (!demoToken) {
      return next(new AppError('UNAUTHORIZED', 401, 'Not logged in'));
    }

    let payload;
    try {
      payload = jwt.verify(demoToken, env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
    }

    if (!payload.sub || !isDemoEmail(payload.email)) {
      return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
    }

    const demoUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true },
    });
    if (!demoUser || !isDemoEmail(demoUser.email)) {
      return next(new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again'));
    }

    req.user = { id: demoUser.id, userId: demoUser.id, email: demoUser.email, clerkUserId: null };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { protect, setAuthCookie, clearAuthCookie, readCookie, COOKIE_NAME };
