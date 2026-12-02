import mongoose from 'mongoose';
import { interestIds } from '../config/catalog.js';
import { preferenceDefaults } from './Notification.js';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, select: false },
  passwordHash: { type: String, required: true, select: false },
  displayName: { type: String, required: true, trim: true, maxlength: 40 },
  bio: { type: String, default: '', maxlength: 160 },
  avatar: {
    url: { type: String, default: null },
    publicId: { type: String, default: null },
  },
  interests: { type: [String], default: [], validate: (values) => values.length <= 10 && values.every((id) => interestIds.has(id)) },
  reputationScore: { type: Number, default: 0, min: 0 },
  rank: { type: String, default: 'Newcomer' },
  badges: { type: [String], default: [] },
  followerCount: { type: Number, default: 0, min: 0 },
  followingCount: { type: Number, default: 0, min: 0 },
  socialRevision: { type: Number, default: 0 },
  reputationRevision: { type: Number, default: 0 },
  authRevision: { type: Number, default: 0 },
  notificationRevision: { type: Number, default: 0 },
  accountStatus: { type: String, enum: ['active', 'deleting'], default: 'active', select: false },
  seedBatch: { type: String, maxlength: 80, select: false },
  mutationLeases: { type: [{ _id: false, id: String, expiresAt: Date }], default: [], select: false },
  notificationPreferences: { type: Object, default: () => ({ ...preferenceDefaults }), select: false },
  counts: {
    posts: { type: Number, default: 0, min: 0 },
    experiences: { type: Number, default: 0, min: 0 },
    saved: { type: Number, default: 0, min: 0 },
  },
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);

// Explicit projections prevent new private model fields from leaking into API responses.
export function serializeUser(user, { owner = false } = {}) {
  const result = {
    id: String(user._id), username: user.username, displayName: user.displayName,
    bio: user.bio, avatar: { url: user.avatar?.url || null, publicId: user.avatar?.publicId || null },
    interests: user.interests, reputationScore: user.reputationScore, rank: user.rank,
    badges: user.badges, followerCount: user.followerCount, followingCount: user.followingCount,
    counts: { posts: user.counts?.posts || 0, experiences: user.counts?.experiences || 0,
      ...(owner ? { saved: user.counts?.saved || 0 } : {}) },
    createdAt: user.createdAt,
  };
  if (owner) result.email = user.email;
  return result;
}
