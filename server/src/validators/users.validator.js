import { z } from 'zod';

import { INTEREST_KEYS, MAX_INTERESTS } from '../config/interests.js';

const interest = z
  .string({ error: 'Pick an interest from the list' })
  .trim()
  .toLowerCase()
  .refine((value) => INTEREST_KEYS.has(value), 'That interest is not available');

/**
 * Partial update: the app sends only what changed. An empty body is a mistake,
 * not a no-op, so it gets a clear error.
 */
export const updateProfileSchema = z
  .object({
    displayName: z
      .string({ error: 'Display name must be text' })
      .trim()
      .min(1, 'Display name is required')
      .max(40, 'Use at most 40 characters')
      .optional(),
    bio: z
      .string({ error: 'Bio must be text' })
      .trim()
      .max(160, 'Use at most 160 characters')
      .optional(),
    interests: z
      .array(interest)
      .max(MAX_INTERESTS, `Choose up to ${MAX_INTERESTS} interests`)
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field to update');
