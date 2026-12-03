const { z } = require('zod');

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));
// bcrypt only uses the first 72 bytes, so cap it there.
const password = z.string().min(8, 'Password must be at least 8 characters').max(72);

const registerBody = z.object({
  email,
  password,
  username: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(1).max(80).optional(),
});

const loginBody = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

module.exports = { registerBody, loginBody };
