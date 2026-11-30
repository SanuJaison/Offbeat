import mongoose from 'mongoose';

const followSchema = new mongoose.Schema(
  {
    follower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    following: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// A user can follow another user only once.
followSchema.index({ follower: 1, following: 1 }, { unique: true });

// Powers "who follows this user", newest first. Also covers lookups by `following`.
followSchema.index({ following: 1, createdAt: -1 });

export const Follow = mongoose.model('Follow', followSchema);
