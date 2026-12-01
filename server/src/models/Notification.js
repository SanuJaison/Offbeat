import mongoose from 'mongoose';

export const preferenceDefaults = { follows: true, likes: true, helpful: true, comments: true, replies: true, mentions: true, experiences: true, messages: true, collections: true };
export const notificationPreferenceKeys = { follow: 'follows', like: 'likes', helpful: 'helpful', comment: 'comments', reply: 'replies', mention: 'mentions', experience: 'experiences', message: 'messages', collection: 'collections' };
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['follow', 'like', 'helpful', 'comment', 'reply', 'mention', 'experience', 'message', 'collection'], required: true },
  key: { type: String, required: true, unique: true }, title: String, body: String,
  referenceType: { type: String, enum: ['post', 'user', 'conversation', 'collection'], required: true }, referenceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  isRead: { type: Boolean, default: false },
  pushRevision: { type: Number, default: 0 },
}, { timestamps: true });
notificationSchema.index({ recipient: 1, _id: -1 }); notificationSchema.index({ recipient: 1, isRead: 1 });
export const Notification = mongoose.model('Notification', notificationSchema);
