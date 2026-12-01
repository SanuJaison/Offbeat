import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  spot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true },
  day: { type: String, required: true },
  linkedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  verificationStatus: { type: String, enum: ['unverified', 'location-confirmed'], default: 'unverified' },
  verificationMethod: { type: String, enum: ['none', 'foreground-location'], default: 'none' },
  distanceBucket: { type: String, enum: ['within-50m', 'within-150m'], default: undefined },
  visitedAt: { type: Date, required: true },
}, { timestamps: true, strict: 'throw' });
visitSchema.index({ user: 1, spot: 1, day: 1 }, { unique: true });
visitSchema.index({ user: 1, _id: -1 });
visitSchema.index({ spot: 1, verificationStatus: 1 });
export const Visit = mongoose.model('Visit', visitSchema);
