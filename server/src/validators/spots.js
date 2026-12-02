import { z } from 'zod';
import { categories, moods, priceRanges, settings } from '../config/catalog.js';

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'This reference is not valid.').transform((value) => value.toLowerCase());
const category = z.enum(categories.map(({ id }) => id));
const mood = z.enum(moods.map(({ id }) => id));
const priceRange = z.enum(priceRanges.map(({ id }) => id));
const setting = z.enum(settings.map(({ id }) => id));
const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);
const unique = (values) => [...new Set(values)];

export const spotSchema = z.object({
  name: z.string().trim().min(3, 'Use at least 3 characters for the spot name.').max(100).refine((value) => /[\p{L}\p{N}]/u.test(value), 'Enter a recognizable place name.'),
  description: z.string().trim().min(20, 'Tell us a little more (at least 20 characters).').max(3000),
  category, address: z.string().trim().min(5, 'Add a helpful address or area.').max(300),
  latitude, longitude,
  mediaIds: z.array(objectId).min(1, 'Add at least one photo.').max(6).refine((values) => unique(values).length === values.length, 'Each photo should appear only once.'),
  moods: z.array(mood).max(8).transform(unique).default([]),
  priceRange: priceRange.default('budget'), setting: setting.default('both'),
  amenities: z.array(z.string().trim().min(1).max(40)).max(12).transform(unique).default([]),
  activities: z.array(z.string().trim().min(1).max(60)).max(10).transform(unique).default([]),
  bestTime: z.string().trim().max(160).default(''), tips: z.string().trim().max(1000).default(''),
}).strict();

// Remove create defaults before making fields optional: PATCH must never reset omitted fields.
export const spotUpdateSchema = spotSchema.extend({
  moods: spotSchema.shape.moods.removeDefault(), priceRange: spotSchema.shape.priceRange.removeDefault(),
  setting: spotSchema.shape.setting.removeDefault(), amenities: spotSchema.shape.amenities.removeDefault(),
  activities: spotSchema.shape.activities.removeDefault(), bestTime: spotSchema.shape.bestTime.removeDefault(),
  tips: spotSchema.shape.tips.removeDefault(),
}).partial()
  .refine((value) => Object.keys(value).length > 0, 'Choose something to update.')
  .refine((value) => (value.latitude === undefined) === (value.longitude === undefined), 'Send latitude and longitude together.');

const queryNumber = z.string().trim().regex(/^-?\d+(?:\.\d+)?$/, 'Use a valid number.').transform(Number);
export const spotQuerySchema = z.object({
  q: z.string().trim().max(100).optional(), category: category.optional(),
  moods: z.string().transform((value) => value ? unique(value.split(',').map((part) => part.trim())) : []).pipe(z.array(mood).max(8)).optional(),
  priceRange: priceRange.optional(), setting: setting.optional(),
  lat: queryNumber.pipe(latitude).optional(), lng: queryNumber.pipe(longitude).optional(),
  radiusKm: queryNumber.pipe(z.number().positive().max(200)).optional(),
  limit: queryNumber.pipe(z.number().int().min(1).max(50)).default(20),
  cursor: z.string().max(512).optional(),
}).strict()
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), 'Send latitude and longitude together.')
  .refine((query) => query.radiusKm === undefined || query.lat !== undefined, 'A distance filter needs a latitude and longitude.');

export function parseSpotQuery(query, nearby = false) {
  const result = spotQuerySchema.safeParse(query);
  if (!result.success || (nearby && result.data.lat === undefined)) {
    const error = new Error(result.success ? 'Nearby discovery needs a latitude and longitude.' : result.error.issues[0].message);
    error.queryValidation = true;
    throw error;
  }
  return result.data;
}

export const mapQuerySchema = spotQuerySchema.safeExtend({
  west: queryNumber.pipe(longitude).optional(), east: queryNumber.pipe(longitude).optional(),
  south: queryNumber.pipe(latitude).optional(), north: queryNumber.pipe(latitude).optional(),
  cursor: z.never().optional(),
  limit: queryNumber.pipe(z.number().int().min(1).max(50)).default(30),
}).refine((query) => {
  const count = ['west', 'east', 'south', 'north'].filter((key) => query[key] !== undefined).length;
  return count === 0 || count === 4;
}, 'Send all four map bounds together.')
  .refine((query) => query.south === undefined || (query.south < query.north && query.west !== query.east), 'Choose a non-empty map area.');
