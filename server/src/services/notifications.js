import { Notification, preferenceDefaults, notificationPreferenceKeys } from '../models/Notification.js';
import { User } from '../models/User.js';
import { UserBlock } from '../models/Social.js';
import { Post } from '../models/Post.js';
import { Collection } from '../models/Collection.js';
import { Conversation } from '../models/Conversation.js';
import { Spot } from '../models/Spot.js';
import { publishToUser } from '../realtime.js';
import { ApiError } from '../middleware/errors.js';
import { queuePushNotification } from './push-delivery.js';

const titles = { follow: 'A new fellow explorer', like: 'A little appreciation', helpful: 'Your story helped someone', comment: 'A new conversation', reply: 'Someone replied', mention: 'You were mentioned', experience: 'Your find inspired a visit', message: 'A new message', collection: 'Your story found a collection' };
const bodies = { follow: 'Started following you.', like: 'Liked your story.', helpful: 'Found your story helpful.', comment: 'Commented on your story.', reply: 'Replied to your comment.', mention: 'Mentioned you in a community story or comment.', experience: 'Shared an experience linked to your story.', message: 'Sent you a private message.', collection: 'Added your story or place to a public collection.' };

async function blockIds(viewer) {
  return (await UserBlock.find({ $or: [{ blocker: viewer }, { blocked: viewer }] })).map((item) => String(item.blocker) === String(viewer) ? item.blocked : item.blocker);
}

export async function queueNotification(input, session) {
  if (!input.recipient || String(input.recipient) === String(input.sender)) return;
  // Serialize recipient creation with account deletion so no late notification
  // can recreate private records after the account cleanup transaction commits.
  const user = await User.findOneAndUpdate({ _id: input.recipient, accountStatus: { $ne: 'deleting' } }, { $inc: { notificationRevision: 1 } }, { session, returnDocument: 'after' }).select('+notificationPreferences');
  if (!user || user.notificationPreferences?.[notificationPreferenceKeys[input.type]] === false) return;
  if (await UserBlock.exists({ $or: [{ blocker: input.recipient, blocked: input.sender }, { blocker: input.sender, blocked: input.recipient }] }).session(session)) return;
  if (await Notification.exists({ key: input.key }).session(session)) return;
  const [notification] = await Notification.create([{ ...input, title: titles[input.type], body: bodies[input.type] }], { session });
  await queuePushNotification(notification, session);
  session.notificationIds?.add(String(notification._id));
}

export async function queueMentions(text, sender, postId, keyPrefix, session, skip = []) {
  const names = [...new Set([...text.matchAll(/(?:^|\s)@([a-zA-Z0-9_.]{3,24})\b/g)].map((match) => match[1].toLowerCase()))].slice(0, 8);
  if (!names.length) return;
  const users = await User.find({ username: { $in: names }, _id: { $nin: [sender, ...skip] } }).select('_id').session(session);
  for (const user of users) await queueNotification({ recipient: user._id, sender, type: 'mention', key: `${keyPrefix}:mention:${user._id}`, referenceType: 'post', referenceId: postId }, session);
}

async function serializeNotification(notification) {
  const sender = notification.sender;
  let reference = { type: notification.referenceType, id: String(notification.referenceId) };
  const blocked = (await blockIds(notification.recipient)).map(String);
  if (notification.referenceType === 'post') {
    const post = await Post.findOne({ _id: notification.referenceId, status: 'active' }).select('author spot');
    if (!post || blocked.includes(String(post.author)) || !(await Spot.exists({ _id: post.spot, status: 'active' }))) reference = null;
  }
  if (notification.referenceType === 'collection') {
    const collection = await Collection.findById(notification.referenceId).select('owner visibility');
    if (!collection || blocked.includes(String(collection.owner)) || (collection.visibility !== 'public' && String(collection.owner) !== String(notification.recipient))) reference = null;
  }
  if (notification.referenceType === 'conversation' && !(await Conversation.exists({ _id: notification.referenceId, participants: { $eq: notification.recipient, $nin: blocked } }))) reference = null;
  return { id: String(notification._id), type: notification.type,
    sender: sender?.username ? { id: String(sender._id), username: sender.username, displayName: sender.displayName, avatar: sender.avatar } : null,
    title: notification.title, body: notification.body, reference, isRead: notification.isRead, createdAt: notification.createdAt };
}

export async function publishNotification(id) {
  const notification = await Notification.findById(id).populate('sender', 'username displayName avatar');
  if (!notification?.sender) return;
  if ((await blockIds(notification.recipient)).some((blocked) => String(blocked) === String(notification.sender._id))) return;
  await publishToUser(notification.recipient, 'notification:new', { notification: await serializeNotification(notification) });
}

function cursorId(value) {
  if (!value) return null;
  try { const id = Buffer.from(value, 'base64url').toString(); if (!/^[a-f0-9]{24}$/i.test(id)) throw new Error(); return id; }
  catch { throw new ApiError(400, 'Invalid page marker.', 'invalid_cursor'); }
}

export async function listNotifications(viewer, query) {
  const cursor = cursorId(query.cursor); const sender = { $nin: await blockIds(viewer) };
  const filter = { recipient: viewer, sender };
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ ...filter, ...(cursor ? { _id: { $lt: cursor } } : {}) }).sort({ _id: -1 }).limit(query.limit + 1).populate('sender', 'username displayName avatar'),
    Notification.countDocuments({ ...filter, isRead: false }),
  ]);
  const page = notifications.slice(0, query.limit);
  return { notifications: await Promise.all(page.map(serializeNotification)), unreadCount,
    nextCursor: notifications.length > query.limit ? Buffer.from(String(page.at(-1)._id)).toString('base64url') : null };
}

export async function readNotification(id, viewer) {
  const notification = await Notification.findOneAndUpdate({ _id: id, recipient: viewer, sender: { $nin: await blockIds(viewer) } }, { $set: { isRead: true } }, { returnDocument: 'after' }).populate('sender', 'username displayName avatar');
  if (!notification) throw new ApiError(404, 'Notification not found.', 'not_found');
  return { notification: await serializeNotification(notification) };
}
export async function readAllNotifications(viewer) {
  const cutoff = new Date(); await Notification.updateMany({ recipient: viewer, isRead: false, createdAt: { $lte: cutoff } }, { $set: { isRead: true } });
  return { unreadCount: await Notification.countDocuments({ recipient: viewer, isRead: false, sender: { $nin: await blockIds(viewer) } }) };
}
export async function notificationPreferences(viewer, patch) {
  const user = patch ? await User.findByIdAndUpdate(viewer, { $set: Object.fromEntries(Object.entries(patch).map(([key, value]) => [`notificationPreferences.${key}`, value])) }, { returnDocument: 'after' }).select('+notificationPreferences') : await User.findById(viewer).select('+notificationPreferences');
  if (!user) throw new ApiError(401, 'Sign in again.', 'authentication_required');
  const preferences = { ...preferenceDefaults, ...user.notificationPreferences };
  return { preferences };
}
