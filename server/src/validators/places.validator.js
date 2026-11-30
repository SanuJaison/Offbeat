import { z } from 'zod';

import {
  BUDGET_KEYS,
  CATEGORY_KEYS,
  ENVIRONMENT_KEYS,
  MAX_PLACE_MOODS,
  MOOD_KEYS,
} from '../config/placeOptions.js';

const single = (values) => z.enum(values).optional();

export const listPlacesQuery = z.object({
  q: z.string().trim().max(80).optional(),
  category: single(CATEGORY_KEYS),
  mood: single(MOOD_KEYS),
  budget: single(BUDGET_KEYS),
  environment: single(ENVIRONMENT_KEYS),
  city: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Multipart fields arrive as strings, so numbers and arrays need a small lift. */
const coordinate = (axis) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value),
    z
      .number({ error: 'Location is required' })
      .min(axis === 'lat' ? -90 : -180, 'Pick a valid location')
      .max(axis === 'lat' ? 90 : 180, 'Pick a valid location'),
  );

const moodsFromForm = z.preprocess((value) => {
  if (value === undefined || value === '') return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [value];
    }
  }
  return value;
}, z.array(z.enum(MOOD_KEYS)).max(MAX_PLACE_MOODS, `Choose up to ${MAX_PLACE_MOODS} moods`));

export const createPlaceSchema = z.object({
  name: z
    .string({ error: 'Place name is required' })
    .trim()
    .min(2, 'Use at least 2 characters')
    .max(80, 'Use at most 80 characters'),
  description: z
    .string({ error: 'Description must be text' })
    .trim()
    .max(600, 'Use at most 600 characters')
    .default(''),
  category: z.enum(CATEGORY_KEYS, { error: 'Choose a category' }),
  moods: moodsFromForm,
  budget: z.enum(BUDGET_KEYS, { error: 'Choose a budget' }).default('free'),
  environment: z.enum(ENVIRONMENT_KEYS, { error: 'Choose indoor or outdoor' }).default('outdoor'),
  area: z.string({ error: 'Area must be text' }).trim().max(80).default(''),
  city: z
    .string({ error: 'City is required' })
    .trim()
    .min(1, 'City is required')
    .max(80, 'Use at most 80 characters'),
  address: z.string({ error: 'Address must be text' }).trim().max(160).default(''),
  lat: coordinate('lat'),
  lng: coordinate('lng'),
});
