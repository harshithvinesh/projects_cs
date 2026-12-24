const { z } = require('zod');

const demoBody = z.object({});

// A small image the browser already resized: data:image/...;base64,… up to ~200 KB.
const AVATAR = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const avatar = z
  .string()
  .max(280_000, 'Photo is too large (max 200 KB)')
  .regex(AVATAR, 'Photo must be a JPEG, PNG or WebP image');

// A UPI ID like name@bank. No other characters, since it goes into a payment link.
const upiId = z.string().trim().regex(/^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,63}$/, 'Enter a UPI ID like name@bank');

const profileBody = z
  .object({
    name: z.string().trim().min(1).max(80).nullable(),
    username: z.string().trim().min(2).max(40),
    avatar: avatar.nullable(),
    upiId: upiId.nullable(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

// Mood theme and weather effects (spec: docs/superpowers/specs/2026-12-04-mood-themes-design.md), roles (F31).
const MOODS = ['RAINY', 'SUNNY', 'SPRING', 'AUTUMN', 'WINTER', 'NIGHT', 'CLASSIC'];
const ROLES = ['STUDENT', 'FREELANCER', 'SALARIED', 'INVESTOR'];
const preferencesBody = z
  .object({
    mood: z.enum(MOODS),
    effects: z.boolean(),
    roles: z.array(z.enum(ROLES)).refine((r) => new Set(r).size === r.length, 'Pick each role once'),
    clientsOn: z.boolean(),
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

module.exports = { MOODS, ROLES, demoBody, profileBody, preferencesBody };
