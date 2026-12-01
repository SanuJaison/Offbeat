import mongoose from 'mongoose';

const reputationEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['spot', 'experience', 'photo', 'helpful', 'confirmed_visit'], required: true },
  key: { type: String, required: true, unique: true }, points: { type: Number, required: true },
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  visit: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', default: null },
  spot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true },
  category: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  active: { type: Boolean, default: true }, reversedAt: { type: Date, default: null }, reversalReason: { type: String, default: null },
}, { timestamps: true });
reputationEventSchema.index({ user: 1, active: 1, _id: -1 });
reputationEventSchema.index({ user: 1, kind: 1, createdAt: 1 });
reputationEventSchema.index({ post: 1, active: 1 });
export const ReputationEvent = mongoose.model('ReputationEvent', reputationEventSchema);
