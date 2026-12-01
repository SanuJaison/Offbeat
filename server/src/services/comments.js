import mongoose from 'mongoose';
import { Comment } from '../models/Comment.js';
import { Post } from '../models/Post.js';
import { Interaction } from '../models/Social.js';
import { ApiError } from '../middleware/errors.js';
import { getPost, publicAuthor } from './posts.js';
import { assertVisibleAuthor, blockedUserIds, readIdCursor, idCursor } from './social.js';
import { transaction } from './transaction.js';
import { queueNotification, queueMentions } from './notifications.js';

const authorFields = 'username displayName avatar rank reputationScore';
function serializeComment(comment, liked, blocked = []) {
  const unavailable = comment.isDeleted || !comment.author || blocked.includes(String(comment.author._id));
  return { id: String(comment._id), postId: String(comment.post), author: unavailable ? null : publicAuthor(comment.author),
    content: unavailable ? '' : comment.content, parentCommentId: comment.parentComment ? String(comment.parentComment) : null,
    depth: comment.depth, likeCount: unavailable ? 0 : comment.likeCount, isLiked: !unavailable && liked,
    isDeleted: unavailable, createdAt: comment.createdAt };
}

export async function getComment(id, viewer) {
  const comment = await Comment.findById(id).populate('author', authorFields);
  if (!comment) throw new ApiError(404, 'Comment not found.', 'not_found');
  await getPost(comment.post, viewer);
  const blocked = (await blockedUserIds(viewer)).map(String);
  const liked = viewer && await Interaction.exists({ user: viewer, targetType: 'comment', targetId: comment._id, type: 'like' });
  return serializeComment(comment, Boolean(liked), blocked);
}

export async function listComments(postId, query, viewer) {
  await getPost(postId, viewer);
  const cursor = readIdCursor(query.cursor);
  const results = await Comment.find({ post: postId, ...(cursor ? { _id: { $gt: cursor } } : {}) }).sort({ _id: 1 }).limit(query.limit + 1).populate('author', authorFields);
  const page = results.slice(0, query.limit);
  const blocked = (await blockedUserIds(viewer)).map(String);
  const liked = new Set(viewer ? (await Interaction.find({ user: viewer, targetType: 'comment', type: 'like', targetId: { $in: page.map((comment) => comment._id) } }).select('targetId')).map((item) => String(item.targetId)) : []);
  return { comments: page.map((comment) => serializeComment(comment, liked.has(String(comment._id)), blocked)), nextCursor: results.length > query.limit ? idCursor(page.at(-1)._id) : null };
}

async function lockPost(postId, viewer, session, { enforceVisibility = true, requireActive = true } = {}) {
  const post = await Post.findOneAndUpdate({ _id: postId, ...(requireActive ? { status: 'active' } : {}) }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
  if (!post) throw new ApiError(404, 'Post not found.', 'not_found');
  if (enforceVisibility) await assertVisibleAuthor(post.author, viewer, session);
  return post;
}

export async function createComment(postId, input, viewer) {
  const id = new mongoose.Types.ObjectId();
  await transaction(async (session) => {
    const post = await lockPost(postId, viewer, session);
    let parent;
    if (input.parentCommentId) {
      parent = await Comment.findOne({ _id: input.parentCommentId, post: postId, isDeleted: false }).session(session);
      if (!parent) throw new ApiError(400, 'Reply to an available comment on this post.', 'invalid_parent');
      await assertVisibleAuthor(parent.author, viewer, session);
      if (parent.depth >= 2) throw new ApiError(400, 'This thread has reached its reply limit. Reply to an earlier comment.', 'thread_depth');
    }
    await Comment.create([{ _id: id, post: postId, author: viewer, content: input.content, parentComment: parent?._id || null, depth: parent ? parent.depth + 1 : 0 }], { session });
    await Post.updateOne({ _id: postId }, { $inc: { 'counts.comments': 1 } }, { session });
    if (parent) await queueNotification({ recipient: parent.author, sender: viewer, type: 'reply', key: `reply:${id}`, referenceType: 'post', referenceId: postId }, session);
    if (!parent || String(parent.author) !== String(post.author)) await queueNotification({ recipient: post.author, sender: viewer, type: 'comment', key: `comment:${id}`, referenceType: 'post', referenceId: postId }, session);
    await queueMentions(input.content, viewer, postId, `comment:${id}`, session, [post.author, ...(parent ? [parent.author] : [])]);
  });
  return getComment(id, viewer);
}

export async function deleteComment(id, viewer) {
  await transaction(async (session) => {
    const comment = await Comment.findById(id).session(session);
    if (!comment) throw new ApiError(404, 'Comment not found.', 'not_found');
    if (String(comment.author) !== String(viewer)) throw new ApiError(403, 'Only the author can remove this comment.', 'forbidden');
    if (comment.isDeleted) return;
    // Ownership authorizes removal even when a block or deleted parent hides the thread.
    await lockPost(comment.post, viewer, session, { enforceVisibility: false, requireActive: false });
    await Comment.updateOne({ _id: comment._id }, { $set: { content: '[deleted]', isDeleted: true, likeCount: 0 } }, { session });
    await Interaction.deleteMany({ targetType: 'comment', targetId: comment._id }, { session });
    await Post.updateOne({ _id: comment.post }, { $inc: { 'counts.comments': -1 } }, { session });
  });
}

export async function setCommentLike(id, viewer, enabled) {
  await transaction(async (session) => {
    const comment = await Comment.findOne({ _id: id, isDeleted: false }).session(session);
    if (!comment) throw new ApiError(404, 'Comment not found.', 'not_found');
    await lockPost(comment.post, viewer, session);
    await assertVisibleAuthor(comment.author, viewer, session);
    const key = { user: viewer, targetType: 'comment', targetId: comment._id, type: 'like' };
    const exists = await Interaction.exists(key).session(session);
    if ((enabled && exists) || (!enabled && !exists)) return;
    if (enabled) await Interaction.create([key], { session }); else await Interaction.deleteOne(key, { session });
    await Comment.updateOne({ _id: comment._id, isDeleted: false }, { $inc: { likeCount: enabled ? 1 : -1 } }, { session });
  });
  return getComment(id, viewer);
}
