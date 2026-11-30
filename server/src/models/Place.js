import mongoose from 'mongoose';

import {
  BUDGET_KEYS,
  CATEGORY_KEYS,
  ENVIRONMENT_KEYS,
  MOOD_KEYS,
} from '../config/placeOptions.js';

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
  },
  { _id: false },
);

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    // GeoJSON order: [longitude, latitude].
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const placeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Place name is required'],
      trim: true,
      maxlength: [80, 'Use at most 80 characters'],
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 100,
    },
    // Normalised name, kept beside the display name so duplicate checks stay cheap.
    nameKey: { type: String, required: true, trim: true, maxlength: 80 },

    description: { type: String, default: '', trim: true, maxlength: 600 },
    category: { type: String, enum: CATEGORY_KEYS, required: true },
    moods: { type: [String], enum: MOOD_KEYS, default: [] },
    budget: { type: String, enum: BUDGET_KEYS, default: 'free' },
    environment: { type: String, enum: ENVIRONMENT_KEYS, default: 'outdoor' },

    address: { type: String, default: '', trim: true, maxlength: 160 },
    area: { type: String, default: '', trim: true, maxlength: 80 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    location: { type: pointSchema, required: true },

    photos: { type: [photoSchema], default: [] },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    source: { type: String, enum: ['seed', 'community'], default: 'community' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

placeSchema.index({ location: '2dsphere' });
placeSchema.index({ slug: 1 }, { unique: true });
placeSchema.index({ nameKey: 1 });
placeSchema.index({ city: 1, category: 1 });
placeSchema.index({ moods: 1 });

export const Place = mongoose.model('Place', placeSchema);
