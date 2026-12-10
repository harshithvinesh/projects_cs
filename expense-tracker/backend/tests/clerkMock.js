import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const jwt = require('jsonwebtoken');
const { createClerkClient } = require('@clerk/express');

export const TEST_CLERK_PUBLISHABLE_KEY = `pk_test_${Buffer.from('test.clerk.accounts.dev$').toString('base64')}`;
export const TEST_CLERK_SECRET_KEY = 'sk_test_clerk_unit_test_secret_key';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

export function signClerkJwt(
  clerkUserId,
  { expiresIn = '5m', azp = 'http://localhost:5173', secretKeyOverride } = {},
) {
  const now = Math.floor(Date.now() / 1000);
  const expOffset = expiresIn === '-1s' ? -60 : 300;
  return jwt.sign(
    {
      sub: clerkUserId,
      sid: `sess_${clerkUserId}`,
      azp,
      v: 2,
      fva: [0, -1],
      nbf: now - 10,
      iat: now,
      exp: now + expOffset,
      iss: 'https://test.clerk.accounts.dev',
    },
    secretKeyOverride || privateKey,
    {
      algorithm: 'RS256',
      keyid: 'test-kid',
      header: { cat: 'cl_B7d4PD111AAA' },
    },
  );
}

export function createClerkMock() {
  const store = new Map();
  let failDeleteError = null;
  let failGetUserError = null;
  const deletedIds = [];

  const users = {
    seed(clerkUserId, { email, verified = true, name, username } = {}) {
      const emailId = `em_${clerkUserId}`;
      store.set(clerkUserId, {
        id: clerkUserId,
        username: username ?? null,
        fullName: name ?? null,
        firstName: name ?? null,
        lastName: null,
        primaryEmailAddressId: email ? emailId : null,
        emailAddresses: email
          ? [
              {
                id: emailId,
                emailAddress: email,
                verification: { status: verified ? 'verified' : 'unverified' },
              },
            ]
          : [],
      });
    },
    setFailDelete(err) {
      failDeleteError = err;
    },
    setFailGetUser(err) {
      failGetUserError = err;
    },
    deletedIds() {
      return [...deletedIds];
    },
    clear() {
      store.clear();
      deletedIds.length = 0;
      failDeleteError = null;
      failGetUserError = null;
    },
    async getUser(id) {
      if (failGetUserError) throw failGetUserError;
      const user = store.get(id);
      if (!user) {
        const err = new Error('Clerk user not found');
        err.status = 404;
        throw err;
      }
      return structuredClone(user);
    },
    async deleteUser(id) {
      if (failDeleteError) throw failDeleteError;
      deletedIds.push(id);
      store.delete(id);
      return { id, deleted: true };
    },
  };

  const base = createClerkClient({
    secretKey: TEST_CLERK_SECRET_KEY,
    publishableKey: TEST_CLERK_PUBLISHABLE_KEY,
    jwtKey: publicKey,
  });

  const client = {
    authenticateRequest: base.authenticateRequest.bind(base),
    users,
  };

  return { client, jwtKey: publicKey, users, signToken: signClerkJwt };
}
