import mongoose from 'mongoose';
import { categories, moods, priceRanges, settings } from '../config/catalog.js';
import { mediaCreditSchema, mediaCredit } from './MediaCredit.js';

const photoSchema = new mongoose.Schema({
  asset: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', required: true },
  url: { type: String, required: true }, width: Number, height: Number,
  credit: { type: mediaCreditSchema, default: undefined },
}, { _id: false });

const spotSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 100 },
  normalizedName: { type: String, required: true },
  description: { type: String, required: true, maxlength: 3000 },
  category: { type: String, required: true, enum: categories.map(({ id }) => id) },
  address: { type: String, required: true, maxlength: 300 },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point', required: true },
    coordinates: { type: [Number], required: true },
  },
  photos: { type: [photoSchema], validate: (photos) => photos.length >= 1 && photos.length <= 6 },
  moods: [{ type: String, enum: moods.map(({ id }) => id) }],
  priceRange: { type: String, enum: priceRanges.map(({ id }) => id), default: 'budget' },
  setting: { type: String, enum: settings.map(({ id }) => id), default: 'both' },
  amenities: { type: [String], default: [] }, activities: { type: [String], default: [] },
  bestTime: { type: String, default: '' }, tips: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['active', 'deleted'], default: 'active' },
  deletedAt: { type: Date, default: null },
  communityPostCount: { type: Number, default: 0 }, revision: { type: Number, default: 0 },
}, { timestamps: true });

spotSchema.index({ location: '2dsphere' });
spotSchema.index({ status: 1, _id: -1 });
spotSchema.index({ status: 1, category: 1, _id: -1 });
spotSchema.index({ normalizedName: 1, status: 1 });
spotSchema.index({ createdBy: 1, status: 1 });
export const Spot = mongoose.model('Spot', spotSchema);

// One tiny lock document per normalized name serializes duplicate checks across API workers.
// It is not a user-facing collection and holds no private location history.
export const SpotNameLock = mongoose.model('SpotNameLock', new mongoose.Schema({
  _id: String, revision: { type: Number, default: 0 },
}, { versionKey: false }));

export function serializeSpot(spot) {
  const author = spot.createdBy;
  return {
    id: String(spot._id), name: spot.name, description: spot.description, category: spot.category,
    address: spot.address, coordinates: { latitude: spot.location.coordinates[1], longitude: spot.location.coordinates[0] },
    photos: spot.photos.map((photo) => ({ id: String(photo.asset), url: photo.url, width: photo.width, height: photo.height, ...mediaCredit(photo) })),
    moods: spot.moods, priceRange: spot.priceRange, setting: spot.setting, amenities: spot.amenities,
    activities: spot.activities, bestTime: spot.bestTime, tips: spot.tips,
    createdBy: author?.username ? {
      id: String(author._id), username: author.username, displayName: author.displayName,
      avatar: { url: author.avatar?.url || null, publicId: author.avatar?.publicId || null },
    } : null,
    createdAt: spot.createdAt, updatedAt: spot.updatedAt,
    ...(Number.isFinite(spot.distanceMeters) ? { distanceKm: Math.round(spot.distanceMeters) / 1000 } : {}),
  };
}
