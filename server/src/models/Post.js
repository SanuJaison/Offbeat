import mongoose from 'mongoose';
import { mediaCreditSchema } from './MediaCredit.js';

const mediaSchema = new mongoose.Schema({ asset: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', required: true }, url: String, width: Number, height: Number, credit: { type: mediaCreditSchema, default: undefined } }, { _id: false });
const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  spot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true },
  originalPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  type: { type: String, enum: ['spot', 'experience', 'recommendation', 'visit'], required: true },
  caption: { type: String, required: true, maxlength: 3000 },
  rating: { type: Number, min: 1, max: 5, default: null },
  media: { type: [mediaSchema], default: [] }, moods: { type: [String], default: [] }, tags: { type: [String], default: [] },
  visitDate: { type: Date, default: null }, visitStatus: { type: String, default: 'unverified' },
  visit: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', default: null },
  counts: { likes: { type: Number, default: 0 }, helpful: { type: Number, default: 0 }, comments: { type: Number, default: 0 }, saves: { type: Number, default: 0 }, reposts: { type: Number, default: 0 } },
  status: { type: String, enum: ['active', 'deleted'], default: 'active' }, revision: { type: Number, default: 0 },
}, { timestamps: true });
postSchema.index({ status: 1, _id: -1 });
postSchema.index({ status: 1, createdAt: -1, _id: -1 });
postSchema.index({ author: 1, status: 1, _id: -1 });
postSchema.index({ spot: 1, status: 1, _id: -1 });
postSchema.index({ spot: 1 }, { unique: true, partialFilterExpression: { type: 'spot', status: 'active' }, name: 'one_active_introduction' });
export const Post = mongoose.model('Post', postSchema);

// Bounded, short-lived rankings give stable pagination even while votes change.
const feedSnapshotSchema = new mongoose.Schema({
  viewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  filterKey: { type: String, required: true }, ids: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
  seed: { type: String, maxlength: 64 },
  expiresAt: { type: Date, expires: 0, required: true },
});
export const FeedSnapshot = mongoose.model('FeedSnapshot', feedSnapshotSchema);
