import { z } from 'zod';
import { interestIds } from './config/catalog.js';

const reserved = new Set(['admin', 'api', 'offbeat', 'support', 'help', 'me', 'users', 'settings', 'profile', 'discover', 'explore', 'create', 'messages', 'login', 'signup', 'privacy', 'terms', 'catalog']);
const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const displayName = z.string().trim().min(1, 'Enter your name.').max(40, 'Use 40 characters or fewer.');

export const registerSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, 'Use at least 3 characters.').max(24)
    .regex(/^[a-z0-9_.]+$/, 'Use letters, numbers, dots or underscores.')
    .refine((value) => !reserved.has(value), 'Choose a different username.'),
  displayName, email,
  password: z.string().min(8, 'Use at least 8 characters.')
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Use a shorter password (up to 72 UTF-8 bytes).'),
}).strict();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(200),
}).strict();

export const refreshSchema = z.object({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{64}$/, 'Your session has expired. Sign in again.') }).strict();
export const deleteAccountSchema = z.object({ password: z.string().min(1, 'Enter your current password.').max(200) }).strict();

export const profileSchema = z.object({
  displayName: displayName.optional(),
  bio: z.string().trim().max(160, 'Use 160 characters or fewer.').optional(),
  interests: z.array(z.string().refine((id) => interestIds.has(id), 'Choose an interest from the list.'))
    .max(10, 'Choose up to 10 interests.').transform((values) => [...new Set(values)]).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Choose something to update.');
