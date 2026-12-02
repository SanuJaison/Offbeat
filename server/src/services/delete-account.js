import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { Post, FeedSnapshot } from '../models/Post.js';
import { Spot } from '../models/Spot.js';
import { Comment } from '../models/Comment.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { Collection, CollectionItem } from '../models/Collection.js';
import { Conversation, Message } from '../models/Conversation.js';
import { Notification } from '../models/Notification.js';
import { Visit } from '../models/Visit.js';
import { ReputationEvent } from '../models/ReputationEvent.js';
import { Follow, UserBlock, Interaction, Report } from '../models/Social.js';
import { activeAccount } from './account-lifecycle.js';
import { queueMediaCleanup } from './media-cleanup.js';
import { summarizeReputation } from './reputation.js';
import { disconnectUser } from '../realtime.js';
import { ApiError } from '../middleware/errors.js';
import { PushDevice, PushDelivery } from '../models/Push.js';

export async function deleteAccount(userId, password) {
  const credentials = await User.findOne({ _id: userId, ...activeAccount }).select('+passwordHash');
  if (!credentials) throw new ApiError(401, 'This account is no longer available.', 'session_expired');
  if (!(await bcrypt.compare(password, credentials.passwordHash))) throw new ApiError(401, 'Your password is incorrect.', 'invalid_credentials', { password: 'Enter your current password.' });
  await mongoose.connection.transaction(async (session) => {
    const user = await User.findOneAndUpdate({ _id: userId, ...activeAccount, passwordHash: credentials.passwordHash,
      mutationLeases: { $not: { $elemMatch: { expiresAt: { $gt: new Date() } } } } }, { $set: { accountStatus: 'deleting' } }, { session, returnDocument: 'after' });
    if (!user) {
      if (!(await User.exists({ _id: userId }).session(session))) throw new ApiError(401, 'This account is no longer available.', 'session_expired');
      throw new ApiError(409, 'Another account change is finishing. Please try deleting again in a moment.', 'account_busy');
    }
    const ownPosts = await Post.find({ author: userId }).select('_id spot').session(session); const postIds = ownPosts.map((post) => post._id);
    const comments = await Comment.find({ $or: [{ author: userId }, { post: { $in: postIds } }] }).select('_id post author').session(session); const commentIds = comments.map((comment) => comment._id);
    const reactions = await Interaction.find({ $or: [{ user: userId }, { targetType: 'post', targetId: { $in: postIds } }] }).session(session);
    const follows = await Follow.find({ $or: [{ follower: userId }, { following: userId }] }).session(session);
    const events = await ReputationEvent.find({ actor: userId }).select('user').session(session);
    const affectedUsers = [...new Set([...reactions.filter((reaction) => reaction.type === 'save').map((reaction) => String(reaction.user)), ...follows.flatMap((follow) => [String(follow.follower), String(follow.following)]), ...events.map((event) => String(event.user))])].filter((id) => id !== String(userId));
    // These writes serialize counter repair with concurrent follows, saves and awards.
    for (const id of affectedUsers.sort()) await User.updateOne({ _id: id }, { $inc: { socialRevision: 1, reputationRevision: 1 } }, { session });
    const affectedPosts = [...new Set([...ownPosts.map((post) => String(post._id)), ...comments.map((comment) => String(comment.post)), ...reactions.filter((reaction) => reaction.targetType === 'post').map((reaction) => String(reaction.targetId))])];
    await Post.updateMany({ _id: { $in: affectedPosts } }, { $inc: { revision: 1 } }, { session });
    const assets = await MediaAsset.find({ owner: userId }).session(session); const assetIds = assets.map((asset) => asset._id);
    await queueMediaCleanup([user.avatar?.publicId, ...assets.map((asset) => asset.publicId)], session);
    await Session.deleteMany({ user: userId }, { session });
    const notificationIds = await Notification.find({ $or: [{ recipient: userId }, { sender: userId }] }).distinct('_id').session(session);
    await PushDevice.deleteMany({ user: userId }, { session });
    await PushDelivery.deleteMany({ $or: [{ recipient: userId }, { notification: { $in: notificationIds } }] }, { session });
    await Interaction.deleteMany({ $or: [{ user: userId }, { targetType: 'post', targetId: { $in: postIds } }, { targetType: 'comment', targetId: { $in: commentIds } }] }, { session });
    await Comment.updateMany({ author: userId }, { $set: { author: null, content: '[deleted]', isDeleted: true, likeCount: 0 } }, { session });
    await Comment.deleteMany({ post: { $in: postIds } }, { session });
    await Post.deleteMany({ author: userId }, { session });
    await CollectionItem.deleteMany({ type: 'post', target: { $in: postIds } }, { session });
    const collections = await Collection.find({ owner: userId }).distinct('_id').session(session);
    await CollectionItem.deleteMany({ collection: { $in: collections } }, { session }); await Collection.deleteMany({ owner: userId }, { session });
    await Visit.deleteMany({ user: userId }, { session });
    await Follow.deleteMany({ $or: [{ follower: userId }, { following: userId }] }, { session });
    await UserBlock.deleteMany({ $or: [{ blocker: userId }, { blocked: userId }] }, { session });
    await Notification.deleteMany({ $or: [{ recipient: userId }, { sender: userId }] }, { session });
    await Report.deleteMany({ $or: [{ reporter: userId }, { targetType: 'user', targetId: userId }, { targetType: 'post', targetId: { $in: postIds } }, { targetType: 'comment', targetId: { $in: commentIds } }] }, { session });
    await FeedSnapshot.deleteMany({ viewer: userId }, { session });
    await ReputationEvent.deleteMany({ user: userId }, { session });
    for (const event of await ReputationEvent.find({ actor: userId }).session(session)) {
      event.actor = null; event.active = false; event.reversedAt = new Date(); event.reversalReason = 'Explorer account deleted'; event.key = `removed-actor:${event._id}`; await event.save({ session });
    }
    // Preserve shared place identity and other explorers' stories while removing owned photos.
    await Spot.updateMany({ createdBy: userId }, { $set: { createdBy: null }, $inc: { revision: 1 } }, { session });
    await Spot.updateMany({ 'photos.asset': { $in: assetIds } }, { $pull: { photos: { asset: { $in: assetIds } } }, $inc: { revision: 1 } }, { session });
    await MediaAsset.deleteMany({ owner: userId }, { session });
    for (const id of [...new Set(ownPosts.map((post) => String(post.spot)))]) await Spot.updateOne({ _id: id }, { $set: { communityPostCount: await Post.countDocuments({ spot: id, status: 'active' }).session(session) } }, { session });
    for (const id of affectedPosts.filter((id) => !postIds.some((own) => String(own) === id))) {
      const counts = {};
      for (const [type, field] of [['like', 'likes'], ['helpful', 'helpful'], ['save', 'saves'], ['repost', 'reposts']]) counts[`counts.${field}`] = await Interaction.countDocuments({ targetType: 'post', targetId: id, type }).session(session);
      counts['counts.comments'] = await Comment.countDocuments({ post: id, isDeleted: false }).session(session);
      await Post.updateOne({ _id: id }, { $set: counts }, { session });
    }
    for (const id of reactions.filter((reaction) => reaction.targetType === 'comment').map((reaction) => reaction.targetId)) await Comment.updateOne({ _id: id }, { $set: { likeCount: await Interaction.countDocuments({ targetType: 'comment', targetId: id, type: 'like' }).session(session) } }, { session });
    for (const id of affectedUsers) {
      const summary = summarizeReputation(await ReputationEvent.find({ user: id, active: true }).session(session).lean());
      await User.updateOne({ _id: id }, { $set: { followerCount: await Follow.countDocuments({ following: id }).session(session), followingCount: await Follow.countDocuments({ follower: id }).session(session), 'counts.saved': await Interaction.countDocuments({ user: id, targetType: 'post', type: 'save' }).session(session), reputationScore: summary.score, rank: summary.rank, badges: summary.badges } }, { session });
    }
    for (const message of await Message.find({ sender: userId }).select('_id').session(session)) await Message.updateOne({ _id: message._id }, { $set: { sender: null, content: '', sharedPost: null, sharedSpot: null, isDeleted: true, clientMessageId: `removed-${message._id}` } }, { session });
    await Conversation.updateMany({ participants: userId }, { $unset: { [`reads.${userId}`]: 1 } }, { session, timestamps: false });
    await User.deleteOne({ _id: userId, accountStatus: 'deleting' }, { session });
  });
  disconnectUser(userId);
}
