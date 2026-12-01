import mongoose from 'mongoose';
import { User, serializeUser } from '../models/User.js';
import { Follow, UserBlock, Report } from '../models/Social.js';
import { Post } from '../models/Post.js';
import { Comment } from '../models/Comment.js';
import { ApiError } from '../middleware/errors.js';
import { transaction } from './transaction.js';
import { queueNotification } from './notifications.js';

export async function blockedUserIds(viewer, session) {
  if (!viewer) return [];
  const query = UserBlock.find({ $or: [{ blocker: viewer }, { blocked: viewer }] }).select('blocker blocked');
  if (session) query.session(session);
  return (await query).map((item) => String(item.blocker) === String(viewer) ? item.blocked : item.blocker);
}

export async function assertVisibleAuthor(author, viewer, session) {
  if (!viewer || !author || String(author) === String(viewer)) return;
  const query = UserBlock.exists({ $or: [{ blocker: viewer, blocked: author }, { blocker: author, blocked: viewer }] });
  if (session) query.session(session);
  if (await query) throw new ApiError(404, 'This content is not available.', 'not_found');
}

async function lockPair(viewer, target, session) {
  if (String(viewer) === String(target)) throw new ApiError(400, 'Choose another explorer.', 'invalid_target');
  for (const id of [String(viewer), String(target)].sort()) {
    const result = await User.updateOne({ _id: id }, { $inc: { socialRevision: 1 } }, { session });
    if (!result.matchedCount) throw new ApiError(404, 'Explorer not found.', 'not_found');
  }
}
export { lockPair as lockSocialPair };

export async function getSocial(target, viewer) {
  const user = await User.findById(target).select('followerCount followingCount');
  if (!user) throw new ApiError(404, 'Explorer not found.', 'not_found');
  const [following, blocked] = viewer ? await Promise.all([Follow.exists({ follower: viewer, following: target }), UserBlock.exists({ blocker: viewer, blocked: target })]) : [false, false];
  return { isFollowing: Boolean(following), isBlocked: Boolean(blocked), followerCount: user.followerCount, followingCount: user.followingCount };
}

async function removeFollow(follower, following, session) {
  const result = await Follow.deleteOne({ follower, following }, { session });
  if (result.deletedCount) {
    await User.updateOne({ _id: follower }, { $inc: { followingCount: -1 } }, { session });
    await User.updateOne({ _id: following }, { $inc: { followerCount: -1 } }, { session });
  }
}

export async function setFollow(viewer, target, enabled) {
  await transaction(async (session) => {
    await lockPair(viewer, target, session);
    const blocked = await UserBlock.exists({ $or: [{ blocker: viewer, blocked: target }, { blocker: target, blocked: viewer }] }).session(session);
    if (enabled && blocked) throw new ApiError(403, 'You cannot follow this explorer.', 'forbidden');
    const existing = await Follow.exists({ follower: viewer, following: target }).session(session);
    if (enabled && !existing) {
      const [follow] = await Follow.create([{ follower: viewer, following: target }], { session });
      await User.updateOne({ _id: viewer }, { $inc: { followingCount: 1 } }, { session });
      await User.updateOne({ _id: target }, { $inc: { followerCount: 1 } }, { session });
      await queueNotification({ recipient: target, sender: viewer, type: 'follow', key: `follow:${viewer}:${target}`, referenceType: 'user', referenceId: viewer }, session);
    } else if (!enabled && existing) await removeFollow(viewer, target, session);
  });
  return getSocial(target, viewer);
}

export async function setBlock(viewer, target, enabled) {
  await transaction(async (session) => {
    await lockPair(viewer, target, session);
    if (enabled) {
      await UserBlock.updateOne({ blocker: viewer, blocked: target }, { $setOnInsert: { blocker: viewer, blocked: target } }, { upsert: true, session });
      await removeFollow(viewer, target, session);
      await removeFollow(target, viewer, session);
    } else await UserBlock.deleteOne({ blocker: viewer, blocked: target }, { session });
  });
  return { isBlocked: enabled };
}

export function readIdCursor(cursor) {
  if (!cursor) return null;
  try { const value = Buffer.from(cursor, 'base64url').toString(); if (!/^[a-f0-9]{24}$/i.test(value)) throw new Error(); return new mongoose.Types.ObjectId(value); }
  catch { throw new ApiError(400, 'This page marker is invalid.', 'invalid_cursor'); }
}
export const idCursor = (id) => Buffer.from(String(id)).toString('base64url');

export async function blockedList(query, viewer) {
  const cursor = readIdCursor(query.cursor);
  const blocks = await UserBlock.find({ blocker: viewer }).select('blocked');
  const users = await User.find({ _id: { $in: blocks.map((block) => block.blocked), ...(cursor ? { $lt: cursor } : {}) } }).sort({ _id: -1 }).limit(query.limit + 1);
  const page = users.slice(0, query.limit);
  return { users: page.map((user) => serializeUser(user)), nextCursor: users.length > query.limit ? idCursor(page.at(-1)._id) : null };
}

export async function userList(query, viewer, target, direction) {
  const blocked = await blockedUserIds(viewer);
  const cursor = readIdCursor(query.cursor);
  const filter = { _id: { $nin: blocked, ...(cursor ? { $lt: cursor } : {}) } };
  if (target) {
    if (!(await User.exists({ _id: target }))) throw new ApiError(404, 'Explorer not found.', 'not_found');
    await assertVisibleAuthor(target, viewer);
    const links = await Follow.find(direction === 'followers' ? { following: target } : { follower: target }).select('follower following');
    filter._id.$in = links.map((link) => direction === 'followers' ? link.follower : link.following);
  } else if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['username', 'displayName'].map((field) => ({ [field]: { $regex: escaped, $options: 'i' } }));
  }
  const users = await User.find(filter).sort({ _id: -1 }).limit(query.limit + 1);
  const page = users.slice(0, query.limit);
  return { users: page.map((user) => serializeUser(user)), nextCursor: users.length > query.limit ? idCursor(page.at(-1)._id) : null };
}

export async function submitReport(input, reporter) {
  const model = input.targetType === 'post' ? Post : input.targetType === 'comment' ? Comment : User;
  if (!(await model.exists({ _id: input.targetId }))) throw new ApiError(404, 'That item no longer exists.', 'not_found');
  const key = { reporter, targetType: input.targetType, targetId: input.targetId };
  let report;
  try { report = await Report.findOneAndUpdate(key, { $setOnInsert: { ...input, reporter } }, { upsert: true, returnDocument: 'after' }); }
  catch (error) { if (error.code !== 11000) throw error; report = await Report.findOne(key); }
  return { report: { id: String(report._id), status: report.status } };
}
