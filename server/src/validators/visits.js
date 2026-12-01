import { z } from 'zod';
import { objectId } from './spots.js';

const visitedAt = z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/)
  .refine((value) => { const date = new Date(value); return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10) && date.getTime() <= Date.now() + 86400000; }, 'Choose a valid past visit date.');
export const visitSchema = z.object({ spotId: objectId, linkedPostId: objectId.optional(), visitedAt: visitedAt.optional() }).strict();
export const checkInSchema = z.object({
  spotId: objectId, linkedPostId: objectId.optional(),
  latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().min(0), timestamp: z.union([z.number().finite().positive(), z.string().datetime()]),
}).strict();
