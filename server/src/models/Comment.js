import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  parentComment: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null },
  depth: { type: Number, min: 0, max: 2, default: 0 },
  content: { type: String, maxlength: 1500, required: true },
  likeCount: { type: Number, default: 0 }, isDeleted: { type: Boolean, default: false },
}, { timestamps: true });
commentSchema.index({ post: 1, _id: 1 });
commentSchema.index({ parentComment: 1 });
export const Comment = mongoose.model('Comment', commentSchema);
