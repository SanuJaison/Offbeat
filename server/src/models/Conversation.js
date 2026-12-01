import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
  pairKey: { type: String, unique: true, required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
  reads: { type: Map, of: Number, default: () => ({}) }, revision: { type: Number, default: 0 }, nextSequence: { type: Number, default: 0 },
}, { timestamps: true });
conversationSchema.index({ participants: 1, updatedAt: -1, _id: -1 });
export const Conversation = mongoose.model('Conversation', conversationSchema);
const messageSchema = new mongoose.Schema({
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true }, sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  content: { type: String, default: '', maxlength: 3000 }, sharedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  sharedSpot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', default: null }, clientMessageId: { type: String, required: true },
  sequence: { type: Number, required: true },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });
messageSchema.index({ sender: 1, clientMessageId: 1 }, { unique: true }); messageSchema.index({ conversation: 1, sequence: -1 }, { unique: true });
export const Message = mongoose.model('Message', messageSchema);
