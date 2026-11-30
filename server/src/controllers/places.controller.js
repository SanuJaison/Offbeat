import {
  BUDGETS,
  CATEGORIES,
  ENVIRONMENTS,
  MAX_PLACE_PHOTOS,
  MOODS,
} from '../config/placeOptions.js';
import { Place } from '../models/Place.js';
import { reviewPhoto } from '../services/photoReview.service.js';
import { assertImage, deleteImage, storePlacePhoto } from '../services/storage.service.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegExp, nameKeyFor, slugify } from '../utils/strings.js';

const DUPLICATE_RADIUS_METERS = 150;
const MAX_SLUG_ATTEMPTS = 50;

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

async function uniqueSlug(name) {
  const base = slugify(name);

  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
    const candidate = attempt === 1 ? base : `${base}-${attempt}`;
    if (!(await Place.exists({ slug: candidate }))) return candidate;
  }

  return `${base}-${Date.now().toString(36)}`;
}

/**
 * Creates a community spot. Photos are screened before they are stored, so a
 * rejected room photo never reaches Cloudinary or the database.
 */
export async function create(req, res) {
  const files = req.files ?? [];

  if (files.length === 0) {
    throw ApiError.validation({ photos: 'Add at least one photo of the place' });
  }

  const { name, description, category, moods, budget, environment, area, city, address, lat, lng } =
    req.body;

  const coordinates = [lng, lat];

  // Cheap canonical-place check before the slower screening step.
  const duplicate = await Place.findOne({
    nameKey: nameKeyFor(name),
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates },
        $maxDistance: DUPLICATE_RADIUS_METERS,
      },
    },
  }).select('slug name');

  if (duplicate) {
    throw new ApiError(409, `"${duplicate.name}" is already on Offbeat nearby`, {
      code: 'duplicate_place',
      fields: { name: 'This place is already on Offbeat' },
      meta: { existingPlace: { slug: duplicate.slug, name: duplicate.name } },
    });
  }

  for (const file of files) {
    assertImage(file.buffer, { field: 'photos' });

    const review = await reviewPhoto(file.buffer, file.mimetype || 'image/jpeg', {
      category,
      categoryContext: 'create',
    });
    if (!review.ok) {
      const field = review.code === 'category_mismatch' ? 'category' : 'photos';
      throw new ApiError(422, review.message, {
        code: review.code ?? 'photo_rejected',
        fields: { [field]: review.message },
        meta: review.meta,
      });
    }
  }

  const stored = [];

  try {
    for (const file of files) {
      stored.push(await storePlacePhoto(file.buffer, req.user.id));
    }

    const place = await Place.create({
      name,
      slug: await uniqueSlug(name),
      nameKey: nameKeyFor(name),
      description,
      category,
      moods,
      budget,
      environment,
      area,
      city,
      address,
      location: { type: 'Point', coordinates },
      photos: stored,
      createdBy: req.user.id,
      source: 'community',
    });

    await place.populate('createdBy', 'username displayName avatar');

    res.status(201).json({ success: true, data: { place } });
  } catch (error) {
    // Never leave uploaded media behind when the place cannot be saved.
    for (const photo of stored) {
      await deleteImage(photo);
    }
    throw error;
  }
}

/**
 * Adds photos to an existing place, including seed places. This is how a fish
 * photo taken on a boat at Kozhikode Beach gets attached to that beach instead
 * of creating a duplicate.
 */
export async function addPhotos(req, res) {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();

  if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
    throw ApiError.notFound('That place does not exist');
  }

  const place = await Place.findOne({ slug });
  if (!place) throw ApiError.notFound('That place does not exist');

  const files = req.files ?? [];
  if (files.length === 0) {
    throw ApiError.validation({ photos: 'Choose at least one photo' });
  }

  const remaining = MAX_PLACE_PHOTOS - place.photos.length;
  if (remaining <= 0) {
    throw ApiError.validation({ photos: `This place already has ${MAX_PLACE_PHOTOS} photos` });
  }
  if (files.length > remaining) {
    throw ApiError.validation({
      photos: `You can add ${remaining} more photo${remaining === 1 ? '' : 's'} to this place`,
    });
  }

  for (const file of files) {
    assertImage(file.buffer, { field: 'photos' });

    const review = await reviewPhoto(file.buffer, file.mimetype || 'image/jpeg', {
      category: place.category,
      categoryContext: 'existing',
    });
    if (!review.ok) {
      throw new ApiError(422, review.message, {
        code: review.code ?? 'photo_rejected',
        fields: { photos: review.message },
        meta: review.meta,
      });
    }
  }

  const stored = [];

  try {
    for (const file of files) {
      stored.push(await storePlacePhoto(file.buffer, req.user.id));
    }

    place.photos.push(...stored);
    await place.save();
    await place.populate('createdBy', 'username displayName avatar');

    res.status(201).json({ success: true, data: { place } });
  } catch (error) {
    for (const photo of stored) {
      await deleteImage(photo);
    }
    throw error;
  }
}
