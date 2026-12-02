import { z } from 'zod';
import { objectId } from './spots.js';
import { categories, moods, priceRanges, settings } from '../config/catalog.js';

const types = ['spot', 'experience', 'recommendation', 'visit'];
const unique = (values) => [...new Set(values)];
const editable = {
  rating: z.number().int().min(1).max(5).nullable().optional(),
  caption: z.string().trim().min(10, 'Write at least 10 characters.').max(3000),
  mediaIds: z.array(objectId).max(6).refine((ids) => unique(ids).length === ids.length, 'Choose each photo once.').optional(),
  moods: z.array(z.enum(moods.map(({ id }) => id))).max(8).transform(unique).optional(),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30).regex(/^[\p{L}\p{N}_-]+$/u, 'Use letters, numbers, underscores or hyphens.')).max(8).transform(unique).optional(),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/, 'Use a date like 2026-12-01.').refine((value) => {
    const date = new Date(value); return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10) && date.getTime() <= Date.now() + 86400000;
  }, 'Choose a valid visit date, no later than today.').nullable().optional(),
};
export const createPostSchema = z.object({ spotId: objectId, type: z.enum(types), originalPostId: objectId.optional(), visitId: objectId.optional(), ...editable }).strict();
export const updatePostSchema = z.object(Object.fromEntries(Object.entries(editable).map(([name, field]) => [name, field.optional()]))).strict().refine((value) => Object.keys(value).length > 0, 'Choose something to update.');
export const commentSchema = z.object({ content: z.string().trim().min(1, 'Write a comment.').max(1500), parentCommentId: objectId.optional() }).strict();
const limit = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(50)).default(20);
export const pageSchema = z.object({ cursor: z.string().max(512).optional(), limit }).strict();
const coordinate = z.string().trim().regex(/^-?\d+(?:\.\d+)?$/).transform(Number);
export const feedSchema = pageSchema.extend({
  source: z.enum(['for-you', 'following', 'trending']).default('for-you'),
  spotId: objectId.optional(), authorId: objectId.optional(), type: z.enum(types).optional(),
  saved: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  q: z.string().trim().max(100).optional(), originalPostId: objectId.optional(),
  seed: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  relatedTo: objectId.optional(), repostedBy: objectId.optional(),
  category: z.enum(categories.map(({ id }) => id)).optional(),
  mood: z.enum(moods.map(({ id }) => id)).optional(),
  moods: z.string().transform((value) => unique(value.split(',').map((part) => part.trim()).filter(Boolean))).pipe(z.array(z.enum(moods.map(({ id }) => id))).max(8)).optional(),
  priceRange: z.enum(priceRanges.map(({ id }) => id)).optional(), setting: z.enum(settings.map(({ id }) => id)).optional(),
  west: coordinate.pipe(z.number().min(-180).max(180)).optional(), east: coordinate.pipe(z.number().min(-180).max(180)).optional(),
  south: coordinate.pipe(z.number().min(-90).max(90)).optional(), north: coordinate.pipe(z.number().min(-90).max(90)).optional(),
  lat: coordinate.pipe(z.number().min(-90).max(90)).optional(),
  lng: coordinate.pipe(z.number().min(-180).max(180)).optional(),
  radiusKm: coordinate.pipe(z.number().positive().max(200)).optional(),
}).refine((query) => (query.lat === undefined) === (query.lng === undefined), 'Send latitude and longitude together.')
  .refine((query) => query.radiusKm === undefined || query.lat !== undefined, 'Nearby discovery needs a location.')
  .refine((query) => !query.authorId || !query.repostedBy, 'Choose authored posts or reposts, not both.')
  .refine((query) => { const count = ['west', 'east', 'south', 'north'].filter((key) => query[key] !== undefined).length; return count === 0 || count === 4; }, 'Send all four map bounds together.')
  .refine((query) => query.south === undefined || (query.south < query.north && query.west !== query.east), 'Choose a non-empty map area.');
export const searchUsersSchema = pageSchema.extend({ q: z.string().trim().max(80).default('') });
export const reportSchema = z.object({ targetType: z.enum(['post', 'comment', 'user']), targetId: objectId,
  reason: z.enum(['spam', 'misleading', 'unsafe', 'harassment', 'other']), description: z.string().trim().max(1000).optional(),
}).strict();
