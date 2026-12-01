import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  url: { type: String, required: true }, publicId: { type: String, required: true, unique: true },
  width: Number, height: Number,
  state: { type: String, enum: ['ready', 'deleting'], default: 'ready' },
  attachedSpot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', default: null, index: true },
  attachedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null, index: true },
}, { timestamps: true });

export const MediaAsset = mongoose.model('MediaAsset', mediaAssetSchema);
export function serializeMedia(asset) { return { id: String(asset._id), url: asset.url, width: asset.width, height: asset.height }; }
