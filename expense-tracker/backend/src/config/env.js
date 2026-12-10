const { z } = require('zod');

// Tests set their own variables and must never pick up the real .env.
if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ quiet: true });
}

const optionalTrimmed = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string({ error: 'DATABASE_URL is required' }).min(1, 'DATABASE_URL is required'),
  // Used as the HMAC key for anonymous log/Sentry IDs and for the local demo session cookie.
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is required (generate one with: openssl rand -hex 32)' })
    .min(32, 'JWT_SECRET must be at least 32 characters (generate one with: openssl rand -hex 32)'),
  // Required everywhere (tests provide test keys via tests/setup.js and mock Clerk).
  CLERK_PUBLISHABLE_KEY: z
    .string({ error: 'CLERK_PUBLISHABLE_KEY is required' })
    .min(1, 'CLERK_PUBLISHABLE_KEY is required'),
  CLERK_SECRET_KEY: z
    .string({ error: 'CLERK_SECRET_KEY is required' })
    .min(1, 'CLERK_SECRET_KEY is required'),
  // Optional: Clerk PEM public key for networkless JWT verification.
  CLERK_JWT_KEY: optionalTrimmed,
  // Comma-separated list of origins allowed to call the API (also Clerk authorizedParties).
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  // Proxies in front of the API: 1 = Render only; 2 = Vercel rewrite + Render (production).
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // Optional: Sentry project DSN. Without it, error tracking is off.
  SENTRY_DSN: optionalTrimmed,
});

function parseEnv(rawEnv = process.env) {
  const parsed = schema.safeParse(rawEnv);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  return {
    ...parsed.data,
    corsOrigins: parsed.data.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean),
  };
}

const env = parseEnv(process.env);
env.parseEnv = parseEnv;

module.exports = env;
