import {
  BUDGETS,
  CATEGORIES,
  ENVIRONMENTS,
  MOODS,
} from '../config/placeOptions.js';
import { Place } from '../models/Place.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegExp } from '../utils/strings.js';

export function listOptions(req, res) {
  res.json({
    success: true,
    data: { categories: CATEGORIES, budgets: BUDGETS, environments: ENVIRONMENTS, moods: MOODS },
  });
}

export async function list(req, res) {
  const { q, category, mood, budget, environment, city, page, limit } = req.validatedQuery;

  const filter = {};
  if (category) filter.category = category;
  if (mood) filter.moods = mood;
  if (budget) filter.budget = budget;
  if (environment) filter.environment = environment;
  if (city) filter.city = new RegExp(`^${escapeRegExp(city)}$`, 'i');

  if (q) {
    const pattern = new RegExp(escapeRegExp(q), 'i');
    filter.$or = [
      { name: pattern },
      { area: pattern },
      { city: pattern },
      { description: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Place.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Place.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      hasMore: skip + items.length < total,
    },
  });
}

export async function getBySlug(req, res) {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();

  if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
    throw ApiError.notFound('That place does not exist');
  }

  const place = await Place.findOne({ slug }).populate('createdBy', 'username displayName avatar');
  if (!place) throw ApiError.notFound('That place does not exist');

  res.json({ success: true, data: { place } });
}
