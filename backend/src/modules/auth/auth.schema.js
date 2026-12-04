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

const googleBody = z.object({
  credential: z.string().min(20, 'Missing Google credential').max(4096),
});

// A small image the browser already resized: data:image/...;base64,… up to ~200 KB.
const AVATAR = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const avatar = z
  .string()
  .max(280_000, 'Photo is too large (max 200 KB)')
  .regex(AVATAR, 'Photo must be a JPEG, PNG or WebP image');

const profileBody = z
  .object({
    name: z.string().trim().min(1).max(80).nullable(),
    username: z.string().trim().min(2).max(40),
    avatar: avatar.nullable(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

const passwordBody = z.object({
  currentPassword: z.string().min(1).max(72).optional(),
  newPassword: password,
});

// Mood theme and weather effects (spec: docs/superpowers/specs/2026-12-04-mood-themes-design.md).
const MOODS = ['RAINY', 'SUNNY', 'SPRING', 'AUTUMN', 'WINTER', 'NIGHT', 'CLASSIC'];
const preferencesBody = z
  .object({
    mood: z.enum(MOODS),
    effects: z.boolean(),
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

module.exports = { registerBody, loginBody, googleBody, profileBody, passwordBody, preferencesBody };
