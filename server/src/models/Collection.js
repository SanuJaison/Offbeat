import mongoose from 'mongoose';

const collectionSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, maxlength: 80 }, description: { type: String, default: '', maxlength: 500 },
  visibility: { type: String, enum: ['private', 'public'], default: 'private' }, revision: { type: Number, default: 0 },
}, { timestamps: true });
collectionSchema.index({ owner: 1, _id: -1 }); collectionSchema.index({ visibility: 1, _id: -1 });
export const Collection = mongoose.model('Collection', collectionSchema);
const itemSchema = new mongoose.Schema({
  collection: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', required: true },
  type: { type: String, enum: ['post', 'spot'], required: true }, target: { type: mongoose.Schema.Types.ObjectId, required: true },
}, { timestamps: true, suppressReservedKeysWarning: true });
itemSchema.index({ collection: 1, type: 1, target: 1 }, { unique: true }); itemSchema.index({ collection: 1, _id: -1 });
export const CollectionItem = mongoose.model('CollectionItem', itemSchema);
