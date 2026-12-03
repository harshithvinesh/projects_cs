// The shared demo account (prisma/seed.js). Its login is public in the README, so visitors
// may use it freely but must not be able to lock others out of it.
const DEMO_EMAIL = 'demo@example.com';

const isDemoEmail = (email) => typeof email === 'string' && email.toLowerCase() === DEMO_EMAIL;

module.exports = { DEMO_EMAIL, isDemoEmail };
