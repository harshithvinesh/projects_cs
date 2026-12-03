const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const AppError = require('../../lib/AppError');
const { DEFAULT_CATEGORIES } = require('../../lib/defaultCategories');
const { verifyGoogleIdToken } = require('../../lib/googleAuth');

const BCRYPT_COST = 12;
const TOKEN_TTL = '1d';

// Compared against when the email doesn't exist (or has no password), so every failed
// login takes the same time and gives the same answer.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    avatar: user.avatar,
    createdAt: user.createdAt,
    hasPassword: Boolean(user.passwordHash),
    googleLinked: Boolean(user.googleId),
  };
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
  });
}

const withDefaultCategories = {
  categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })) },
};

async function register({ email, password, username, name }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('CONFLICT', 409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await prisma.user.create({
    data: { email, passwordHash, username: username || email.split('@')[0], name, ...withDefaultCategories },
  });
  return publicUser(user);
}

// `guard` (lib/loginGuard) locks an email after repeated wrong passwords.
async function login({ email, password }, { guard } = {}) {
  const lockedMs = guard?.lockedFor(email) ?? 0;
  if (lockedMs > 0) {
    const minutes = Math.ceil(lockedMs / 60000);
    throw new AppError('ACCOUNT_LOCKED', 429, `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
  }
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) {
    guard?.recordFailure(email);
    throw new AppError('UNAUTHORIZED', 401, 'Invalid email or password');
  }
  guard?.recordSuccess(email);
  return { token: signToken(user), user: publicUser(user) };
}

// "Sign in with Google": find the account by Google id, else link by verified email, else create.
async function googleSignIn({ credential }, { getKeys } = {}) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError('GOOGLE_NOT_CONFIGURED', 503, 'Google sign-in is not set up on this server');
  }
  const google = await verifyGoogleIdToken(credential, { clientId: env.GOOGLE_CLIENT_ID, getKeys });

  let user = await prisma.user.findUnique({ where: { googleId: google.googleId } });
  let created = false;
  if (!user) {
    const byEmail = await prisma.user.findUnique({ where: { email: google.email } });
    if (byEmail) {
      user = await prisma.user.update({
        where: { id: byEmail.id },
        data: { googleId: google.googleId, ...(!byEmail.name && google.name && { name: google.name }) },
      });
    } else {
      user = await prisma.user.create({
        data: {
          email: google.email,
          googleId: google.googleId,
          username: google.email.split('@')[0].slice(0, 40),
          name: google.name,
          ...withDefaultCategories,
        },
      });
      created = true;
    }
  }
  return { token: signToken(user), user: publicUser(user), created };
}

async function getUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  return publicUser(user);
}

async function updateProfile(userId, data) {
  const user = await prisma.user.update({ where: { id: userId }, data });
  return publicUser(user);
}

// Set a first password (Google-only accounts) or change it (current password required).
async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  if (user.passwordHash) {
    const ok = currentPassword ? await bcrypt.compare(currentPassword, user.passwordHash) : false;
    if (!ok) {
      throw new AppError('VALIDATION_ERROR', 400, 'Current password is incorrect', [
        { field: 'currentPassword', message: 'Current password is incorrect' },
      ]);
    }
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_COST) } });
}

module.exports = { register, login, googleSignIn, getUser, updateProfile, changePassword };
