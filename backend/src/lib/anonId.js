const crypto = require('node:crypto');
const env = require('../config/env');

// Keyed hashes, so logs, Sentry and the rate-limit table never hold a user id or an email
// in a form someone could reverse without the server's secret.
function hmacHex(label, value) {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`${label}:${value}`).digest('hex');
}

const anonUserId = (userId) => hmacHex('log', userId).slice(0, 12);

module.exports = { hmacHex, anonUserId };
