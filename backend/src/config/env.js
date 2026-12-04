const { z } = require('zod');

// Tests set their own variables and must never pick up the real .env.
if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ quiet: true });
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string({ error: 'DATABASE_URL is required' }).min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is required (generate one with: openssl rand -hex 32)' })
    .min(32,'JWT_SECRET must be at least 32 characters (generate one with: openssl rand -hex 32)'),
  // Comma-separated list of origins allowed to call the API.
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  // Proxies in front of the API: 1 = Render only; 2 = Vercel rewrite + Render (production).
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // Optional: the Google OAuth web client ID. Without it, Google sign-in is switched off.
  // Empty (e.g. Docker passing an unset variable) counts as not set.
  GOOGLE_CLIENT_ID: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
  // Optional: Sentry project DSN. Without it, error tracking is off.
  SENTRY_DSN: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

const env = {
  ...parsed.data,
  corsOrigins: parsed.data.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean),
};

module.exports = env;
