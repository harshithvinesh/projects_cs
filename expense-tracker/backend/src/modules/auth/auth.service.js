const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const AppError = require('../../lib/AppError');
const { DEFAULT_CATEGORIES } = require('../../lib/defaultCategories');

const BCRYPT_COST = 12;
const TOKEN_TTL = '1d';

// Compared against when the email doesn't exist, so a wrong email and a wrong
// password take the same time and give the same answer.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    avatar: user.avatar,
  };
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
  });
}

async function register({ email, password, username, name }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('CONFLICT', 409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      username: username || email.split('@')[0],
      name,
      categories: {
        create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })),
      },
    },
  });
  return publicUser(user);
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) {
    throw new AppError('UNAUTHORIZED', 401, 'Invalid email or password');
  }
  return { token: signToken(user), user: publicUser(user) };
}

async function getUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  return publicUser(user);
}

module.exports = { register, login, getUser };
