import { z } from 'zod';

// These paths exist in the app, so they cannot belong to a user.
const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'api',
  'offbeat',
  'support',
  'help',
  'me',
  'user',
  'users',
  'settings',
  'profile',
  'discover',
  'explore',
  'create',
  'messages',
  'login',
  'signin',
  'signup',
  'about',
  'privacy',
  'terms',
]);

const username = z
  .string({ error: 'Username is required' })
  .trim()
  .toLowerCase()
  .min(3, 'Use at least 3 characters')
  .max(24, 'Use at most 24 characters')
  .regex(/^[a-z0-9_.]+$/, 'Use only letters, numbers, dots and underscores')
  .refine((value) => !RESERVED_USERNAMES.has(value), 'That username is not available');

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address' }));

const password = z
  .string({ error: 'Password is required' })
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters');

export const registerSchema = z.object({
  username,
  email,
  password,
  displayName: z
    .string({ error: 'Display name is required' })
    .trim()
    .min(1, 'Display name is required')
    .max(40, 'Use at most 40 characters'),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string({ error: 'Refresh token is required' }).min(1, 'Refresh token is required'),
});
