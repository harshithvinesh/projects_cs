const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const AppError = require('../../lib/AppError');
const { DEFAULT_CATEGORIES, ROLE_CATEGORIES, WORK_CATEGORIES } = require('../../lib/defaultCategories');
const { verifiedPrimaryEmail, clerkDisplayName } = require('../../lib/clerk');
const { isDemoEmail, DEMO_EMAIL } = require('../../lib/demo');

const TOKEN_TTL = '1d';

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    avatar: user.avatar,
    createdAt: user.createdAt,
    isDemo: isDemoEmail(user.email),
    mood: user.mood,
    effects: user.effects,
    moodChosenAt: user.moodChosenAt ?? null,
    roles: user.roles,
    rolesChosenAt: user.rolesChosenAt ?? null,
    clientsOn: user.clientsOn ?? null,
    upiId: user.upiId ?? null,
  };
}

function signDemoToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
  });
}

const withDefaultCategories = {
  categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: c.rules || [] })) },
};

// The demo login is public, so it can't change its profile, preferences, or be deleted.
const DEMO_READ_ONLY = () =>
  new AppError('DEMO_READ_ONLY', 403, "The demo account can't change its profile or settings.");

async function demoLogin() {
  const user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (!user) {
    throw new AppError('DEMO_NOT_AVAILABLE', 503, 'Demo account is not set up on this server');
  }
  return { token: signDemoToken(user), user: publicUser(user) };
}

function deriveUsername(clerkUser, email) {
  const candidate = (clerkUser.username || email.split('@')[0] || 'user').trim();
  const safe = candidate.length >= 2 ? candidate : `${candidate}00`;
  return safe.slice(0, 40);
}

// Link an existing User by verified email, or create one with default categories on first Clerk sign-in.
async function linkOrCreateClerkUser(clerkUserId, clerkUser) {
  const email = verifiedPrimaryEmail(clerkUser);
  if (!email) {
    throw new AppError('EMAIL_NOT_VERIFIED', 403, 'Please verify your email address before signing in');
  }
  if (isDemoEmail(email)) {
    throw new AppError('DEMO_READ_ONLY', 403, 'Use the demo login for the demo account');
  }

  const name = clerkDisplayName(clerkUser);
  const byEmail = await prisma.user.findUnique({ where: { email } });
  if (byEmail) {
    if (byEmail.clerkUserId && byEmail.clerkUserId !== clerkUserId) {
      throw new AppError('CONFLICT', 409, 'An account with this email is already linked to another sign-in');
    }
    return prisma.user.update({
      where: { id: byEmail.id },
      data: { clerkUserId, ...(!byEmail.name && name && { name }) },
    });
  }

  return prisma.user.create({
    data: {
      clerkUserId,
      email,
      username: deriveUsername(clerkUser, email),
      name,
      ...withDefaultCategories,
    },
  });
}

async function resolveClerkUser(clerkUserId, clerkUsers) {
  const existing = await prisma.user.findUnique({ where: { clerkUserId } });
  if (existing) return existing;

  let clerkUser;
  try {
    clerkUser = await clerkUsers.getUser(clerkUserId);
  } catch (err) {
    if (err?.status === 404) {
      throw new AppError('UNAUTHORIZED', 401, 'Session expired or invalid, please log in again');
    }
    throw err;
  }

  try {
    return await linkOrCreateClerkUser(clerkUserId, clerkUser);
  } catch (err) {
    // Concurrent first-request race: another parallel request linked or created this user first.
    if (err?.code === 'P2002') {
      const winner = await prisma.user.findUnique({ where: { clerkUserId } });
      if (winner) return winner;
      // Email race on create: retry linking once against the newly created row.
      return linkOrCreateClerkUser(clerkUserId, clerkUser);
    }
    throw err;
  }
}

async function getUser(userId, clerkUsers) {
  let user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');

  if (user.clerkUserId && clerkUsers) {
    try {
      const clerkUser = await clerkUsers.getUser(user.clerkUserId);
      const nextEmail = verifiedPrimaryEmail(clerkUser);
      if (nextEmail && nextEmail !== user.email && !isDemoEmail(nextEmail)) {
        try {
          user = await prisma.user.update({ where: { id: user.id }, data: { email: nextEmail } });
        } catch (err) {
          // If another user already holds that email, keep the old one.
          if (err?.code !== 'P2002') throw err;
        }
      }
    } catch (err) {
      // Transient Clerk API failures should not lock the user out of /me.
      if (err?.status === 404) {
        throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
      }
    }
  }

  return publicUser(user);
}

async function updateProfile(userId, data) {
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!current) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  if (isDemoEmail(current.email)) throw DEMO_READ_ONLY();
  const user = await prisma.user.update({ where: { id: userId }, data });
  return publicUser(user);
}

// Saving roles (F31), even none via Skip, records rolesChosenAt, so the question is asked only once.
// Each newly picked role brings its income category, and freelancing the work categories (F16). Becoming a freelancer clears the Clients switch;
// anyone else who already has clients keeps seeing them.
const seesClients = (roles) => roles.length === 0 || roles.includes('FREELANCER');

async function roleChanges(userId, current, roles) {
  const added = roles.filter((r) => !current.roles.includes(r));
  const categories = added.map((r) => ROLE_CATEGORIES[r]).filter(Boolean);
  if (seesClients(roles) && (!current.rolesChosenAt || !seesClients(current.roles))) categories.push(...WORK_CATEGORIES);
  if (categories.length) {
    await prisma.category.createMany({ data: categories.map((c) => ({ ...c, rules: [], userId })), skipDuplicates: true });
  }
  let clientsOn = current.clientsOn;
  if (seesClients(roles) && !seesClients(current.roles)) clientsOn = null;
  else if (!seesClients(roles) && clientsOn === null && (await prisma.client.count({ where: { userId } }))) clientsOn = true;
  return { roles, rolesChosenAt: new Date(), clientsOn };
}

// Mood and weather effects. Choosing a mood (even Classic, via Skip) records moodChosenAt,
// so the picker is shown only once. The shared demo account keeps its mood in the browser tab.
async function updatePreferences(userId, { mood, effects, roles, clientsOn }) {
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, roles: true, rolesChosenAt: true, clientsOn: true },
  });
  if (!current) throw new AppError('UNAUTHORIZED', 401, 'Account no longer exists');
  if (isDemoEmail(current.email)) throw DEMO_READ_ONLY();
  const data = roles ? await roleChanges(userId, current, roles) : {};
  if (clientsOn !== undefined) data.clientsOn = clientsOn;
  if (effects !== undefined) data.effects = effects;
  if (mood !== undefined) {
    data.mood = mood;
    data.moodChosenAt = new Date();
  }
  const user = await prisma.user.update({ where: { id: userId }, data });
  return publicUser(user);
}

module.exports = { demoLogin, resolveClerkUser, getUser, updateProfile, updatePreferences, publicUser };
