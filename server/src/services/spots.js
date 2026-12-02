import { mediaCredit } from '../models/MediaCredit.js';
import mongoose from 'mongoose';
import { Spot, SpotNameLock, serializeSpot } from '../models/Spot.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { ApiError } from '../middleware/errors.js';
import { Post } from '../models/Post.js';
import { Visit } from '../models/Visit.js';
import { createIntroductionForSpot } from './posts.js';
import { distanceMeters } from '../utils/geo.js';
export { distanceMeters } from '../utils/geo.js';
import { transaction } from './transaction.js';

const authorFields = 'username displayName avatar';
export function normalizeSpotName(name) {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

async function withNameLock(name, operation) {
  try { await SpotNameLock.updateOne({ _id: name }, { $setOnInsert: { revision: 0 } }, { upsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
  return transaction(async (session) => {
    await SpotNameLock.updateOne({ _id: name }, { $inc: { revision: 1 } }, { session });
    return operation(session);
  });
}

async function assertCanonical(name, coordinates, session, exceptId) {
  const candidates = await Spot.find({ normalizedName: name, status: 'active', ...(exceptId ? { _id: { $ne: exceptId } } : {}) })
    .select('_id location').session(session).lean();
  const existing = candidates.find((spot) => distanceMeters(spot.location.coordinates, coordinates) <= 100);
  if (existing) {
    const error = new ApiError(409, 'This place is already on Offbeat. Add your experience to its existing page.', 'duplicate_spot', { name: 'A matching place already exists nearby.' });
    error.meta = { existingSpotId: String(existing._id) };
    throw error;
  }
}

async function attachMedia(ids, userId, spotId, session) {
  const assets = await MediaAsset.find({
    _id: { $in: ids }, owner: userId, state: 'ready',
    $and: [{ $or: [{ attachedSpot: null }, { attachedSpot: spotId }] }, { $or: [{ attachedPost: null }, { attachedSpot: spotId }] }],
  }).session(session);
  if (assets.length !== ids.length) throw new ApiError(400, 'Some photos are unavailable or belong to another post. Upload your own photos.', 'invalid_media', { mediaIds: 'Choose your own available photos.' });
  await MediaAsset.updateMany({ attachedSpot: spotId, _id: { $nin: ids } }, { $set: { attachedSpot: null } }, { session });
  await MediaAsset.updateMany({ _id: { $in: ids } }, { $set: { attachedSpot: spotId } }, { session });
  const indexed = new Map(assets.map((asset) => [String(asset._id), asset]));
  return ids.map((id) => { const asset = indexed.get(id); return { asset: asset._id, url: asset.url, width: asset.width, height: asset.height, ...mediaCredit(asset) }; });
}

export async function createSpot(input, userId) {
  const { mediaIds, latitude, longitude, ...fields } = input;
  const name = normalizeSpotName(input.name);
  const coordinates = [longitude, latitude];
  const spotId = new mongoose.Types.ObjectId();
  await withNameLock(name, async (session) => {
    await assertCanonical(name, coordinates, session);
    const photos = await attachMedia(mediaIds, userId, spotId, session);
    const [spot] = await Spot.create([{ ...fields, _id: spotId, normalizedName: name, location: { type: 'Point', coordinates }, photos, createdBy: userId }], { session });
    await createIntroductionForSpot(spot, userId, session);
  });
  return getSpot(spotId);
}

export async function updateSpot(id, input, userId) {
  const existing = await Spot.findOne({ _id: id, status: 'active' });
  if (!existing) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
  if (String(existing.createdBy) !== String(userId)) throw new ApiError(403, 'Only the contributor can edit this spot.', 'forbidden');
  const name = normalizeSpotName(input.name || existing.name);
  await withNameLock(name, async (session) => {
    const spot = await Spot.findOne({ _id: id, status: 'active', createdBy: userId }).session(session);
    if (!spot) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
    if (input.name === undefined && normalizeSpotName(spot.name) !== name) throw new ApiError(409, 'This spot changed while you were editing. Open it again and retry.', 'spot_changed');
    const coordinates = input.latitude === undefined ? spot.location.coordinates : [input.longitude, input.latitude];
    const moving = coordinates[0] !== spot.location.coordinates[0] || coordinates[1] !== spot.location.coordinates[1];
    if (moving && await Visit.exists({ spot: spot._id, verificationStatus: 'location-confirmed' }).session(session)) throw new ApiError(409, 'This place has location-confirmed visits, so its coordinates can no longer be changed.', 'spot_location_locked');
    await assertCanonical(name, coordinates, session, spot._id);
    const { mediaIds, latitude, longitude, ...fields } = input;
    Object.assign(spot, fields, { normalizedName: name, location: { type: 'Point', coordinates } });
    if (mediaIds) spot.photos = await attachMedia(mediaIds, userId, spot._id, session);
    await spot.save({ session });
  });
  return getSpot(id);
}

export async function deleteSpot(id, userId) {
  await mongoose.connection.transaction(async (session) => {
    const spot = await Spot.findOneAndUpdate({ _id: id, status: 'active' }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
    if (!spot) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
    if (String(spot.createdBy) !== String(userId)) throw new ApiError(403, 'Only the contributor can remove this spot.', 'forbidden');
    if (await Post.exists({ spot: spot._id, status: 'active' }).session(session)) throw new ApiError(409, 'This place has community stories. Remove your own posts first; other explorers’ experiences keep the place available.', 'spot_has_posts');
    if (await Visit.exists({ spot: spot._id }).session(session)) throw new ApiError(409, 'This place already has visit history and remains a shared community place.', 'spot_has_visits');
    await Spot.updateOne({ _id: id }, { $set: { status: 'deleted', deletedAt: new Date() } }, { session });
  });
}

export async function getSpot(id) {
  const spot = await Spot.findOne({ _id: id, status: 'active' }).populate('createdBy', authorFields);
  if (!spot) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
  const [community] = await Post.aggregate([{ $match: { spot: spot._id, status: 'active' } }, { $group: {
    _id: null, posts: { $sum: 1 }, experiences: { $sum: { $cond: [{ $eq: ['$type', 'experience'] }, 1, 0] } },
    saves: { $sum: '$counts.saves' }, helpful: { $sum: '$counts.helpful' },
  } }]);
  return { ...serializeSpot(spot), community: { posts: community?.posts || 0, experiences: community?.experiences || 0, saves: community?.saves || 0, helpful: community?.helpful || 0 } };
}

function readCursor(value, nearby) {
  if (!value) return null;
  try {
    const cursor = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (!/^[a-f0-9]{24}$/i.test(cursor.id) || (nearby && (!Number.isFinite(cursor.distance) || cursor.distance < 0))) throw new Error();
    return { id: new mongoose.Types.ObjectId(cursor.id), distance: cursor.distance };
  } catch { throw new ApiError(400, 'This page marker is invalid. Start your search again.', 'invalid_cursor'); }
}

export async function listSpots(query) {
  const filter = { status: 'active' };
  if (query.category) filter.category = query.category;
  if (query.priceRange) filter.priceRange = query.priceRange;
  if (query.setting) filter.setting = query.setting;
  if (query.moods?.length) filter.moods = { $all: query.moods };
  if (query.q) {
    const pattern = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['name', 'address', 'description'].map((field) => ({ [field]: { $regex: pattern, $options: 'i' } }));
  }
  const nearby = query.lat !== undefined;
  const cursor = readCursor(query.cursor, nearby);
  let results;
  if (nearby) {
    const stages = [{ $geoNear: { near: { type: 'Point', coordinates: [query.lng, query.lat] }, key: 'location', distanceField: 'distanceMeters', spherical: true, maxDistance: (query.radiusKm || 25) * 1000, query: filter } }];
    if (cursor) stages.push({ $match: { $or: [{ distanceMeters: { $gt: cursor.distance } }, { distanceMeters: cursor.distance, _id: { $gt: cursor.id } }] } });
    stages.push({ $sort: { distanceMeters: 1, _id: 1 } }, { $limit: query.limit + 1 });
    results = await Spot.aggregate(stages);
    await Spot.populate(results, { path: 'createdBy', select: authorFields });
  } else {
    if (cursor) filter._id = { $lt: cursor.id };
    results = await Spot.find(filter).sort({ _id: -1 }).limit(query.limit + 1).populate('createdBy', authorFields).lean();
  }
  const hasMore = results.length > query.limit;
  const page = results.slice(0, query.limit);
  const last = page.at(-1);
  return {
    spots: page.map(serializeSpot),
    nextCursor: hasMore ? Buffer.from(JSON.stringify({ id: String(last._id), ...(nearby ? { distance: last.distanceMeters } : {}) })).toString('base64url') : null,
  };
}
