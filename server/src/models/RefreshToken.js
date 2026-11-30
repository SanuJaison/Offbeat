import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    // TTL index: MongoDB removes the document once the token can no longer be used.
    expiresAt: { type: Date, required: true, expires: 0 },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Used when ending every session for a user after a replayed token.
refreshTokenSchema.index({ user: 1, revokedAt: 1 });

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
