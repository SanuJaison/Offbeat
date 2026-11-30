import mongoose from 'mongoose';
import { RANKS } from '../config/constants.js';

const avatarSchema = new mongoose.Schema(
  {
    url: { type: String, default: null },
    publicId: { type: String, default: null },
  },
  { _id: false },
);

const badgeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    awardedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Use at least 3 characters'],
      maxlength: [24, 'Use at most 24 characters'],
      match: [/^[a-z0-9_.]+$/, 'Use only letters, numbers, dots and underscores'],
    },
    // Only loaded when explicitly selected. Public user responses must never include it.
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      select: false,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      maxlength: [40, 'Use at most 40 characters'],
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [160, 'Use at most 160 characters'],
    },
    avatar: {
      type: avatarSchema,
      default: () => ({}),
    },
    interests: {
      type: [String],
      default: [],
      validate: {
        validator: (values) => values.length <= 10,
        message: 'Choose up to 10 interests',
      },
    },

    // Counters instead of embedding follower arrays, per the spec's indexing guidance.
    followerCount: { type: Number, default: 0, min: 0 },
    followingCount: { type: Number, default: 0, min: 0 },

    reputationScore: { type: Number, default: 0, min: 0 },
    rank: { type: String, enum: RANKS, default: 'newcomer' },
    badges: { type: [badgeSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);

export const User = mongoose.model('User', userSchema);
