const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const AppError = require('./AppError');

// Verifies the ID token Google's "Sign in with Google" button gives the browser
// (https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
// No Google library: Google publishes its signing keys as JWKs, and Node can read JWKs natively.

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

// Google's keys rotate; keep them as long as Google's Cache-Control allows (min 5 minutes).
let cache = { keys: null, until: 0 };

async function fetchGoogleKeys() {
  if (cache.keys && Date.now() < cache.until) return cache.keys;
  const res = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new AppError('GOOGLE_UNAVAILABLE', 503, 'Could not reach Google to check the sign-in. Please try again.');
  const { keys } = await res.json();
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1] || 300);
  cache = { keys, until: Date.now() + Math.max(300, maxAge) * 1000 };
  return keys;
}

const invalid = () => new AppError('UNAUTHORIZED', 401, 'Google sign-in could not be verified. Please try again.');

/**
 * @param {string} idToken  the `credential` from Google Identity Services
 * @param {{ clientId: string, getKeys?: () => Promise<object[]> }} options
 * @returns {Promise<{ googleId: string, email: string, name?: string, picture?: string }>}
 */
async function verifyGoogleIdToken(idToken, { clientId, getKeys = fetchGoogleKeys }) {
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded?.header?.kid) throw invalid();

  const jwk = (await getKeys()).find((k) => k.kid === decoded.header.kid);
  if (!jwk) throw invalid();

  let payload;
  try {
    payload = jwt.verify(idToken, crypto.createPublicKey({ key: jwk, format: 'jwk' }), {
      algorithms: ['RS256'],
      audience: clientId,
      issuer: ISSUERS,
    });
  } catch {
    throw invalid(); // bad signature, wrong audience/issuer, or expired
  }

  // Only trust the email for linking accounts if Google has verified it.
  if (!payload.sub || !payload.email || payload.email_verified !== true) throw invalid();

  return {
    googleId: String(payload.sub),
    email: String(payload.email).toLowerCase(),
    name: payload.name ? String(payload.name).slice(0, 80) : undefined,
    picture: payload.picture ? String(payload.picture) : undefined,
  };
}

module.exports = { verifyGoogleIdToken, fetchGoogleKeys };
