import { z } from 'zod';

import {
  BUDGET_KEYS,
  CATEGORY_KEYS,
  ENVIRONMENT_KEYS,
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
