import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  publicId: { type: String, required: true, unique: true },
  state: { type: String, enum: ['pending', 'failed'], default: 'pending' },
  attempts: { type: Number, default: 0 }, nextAttemptAt: { type: Date, default: Date.now }, lockedUntil: { type: Date, default: () => new Date(0) },
}, { timestamps: true });
schema.index({ state: 1, nextAttemptAt: 1, lockedUntil: 1 });
export const MediaCleanup = mongoose.model('MediaCleanup', schema);
