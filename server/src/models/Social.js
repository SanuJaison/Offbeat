import mongoose from 'mongoose';

const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref, required: true });
const interactionSchema = new mongoose.Schema({
  user: id('User'), targetType: { type: String, enum: ['post', 'comment'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  type: { type: String, enum: ['like', 'helpful', 'save', 'hide', 'repost'], required: true },
}, { timestamps: true });
interactionSchema.index({ user: 1, targetType: 1, targetId: 1, type: 1 }, { unique: true });
interactionSchema.index({ targetId: 1, type: 1 });
export const Interaction = mongoose.model('Interaction', interactionSchema);

const followSchema = new mongoose.Schema({ follower: id('User'), following: id('User') }, { timestamps: true });
followSchema.index({ follower: 1, following: 1 }, { unique: true });
followSchema.index({ following: 1, _id: -1 });
export const Follow = mongoose.model('Follow', followSchema);

const blockSchema = new mongoose.Schema({ blocker: id('User'), blocked: id('User') }, { timestamps: true });
blockSchema.index({ blocker: 1, blocked: 1 }, { unique: true });
blockSchema.index({ blocked: 1 });
export const UserBlock = mongoose.model('UserBlock', blockSchema);

const reportSchema = new mongoose.Schema({
  reporter: id('User'), targetType: { type: String, enum: ['post', 'comment', 'user'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  reason: { type: String, enum: ['spam', 'misleading', 'unsafe', 'harassment', 'other'], required: true },
  description: { type: String, default: '', maxlength: 1000 }, status: { type: String, default: 'open' },
}, { timestamps: true });
reportSchema.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });
export const Report = mongoose.model('Report', reportSchema);
