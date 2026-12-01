import { Conversation, Message } from '../models/Conversation.js';
import { UserBlock } from '../models/Social.js';
import { Post } from '../models/Post.js';
import { Spot } from '../models/Spot.js';
import { ApiError } from '../middleware/errors.js';
import { blockedUserIds, assertVisibleAuthor, lockSocialPair } from './social.js';
import { getPost, publicAuthor } from './posts.js';
import { transaction } from './transaction.js';
import { queueNotification } from './notifications.js';
import { publishToUser } from '../realtime.js';

const userFields = 'username displayName avatar rank reputationScore';
async function assertUnblocked(viewer, other, session) {
  const query = UserBlock.exists({ $or: [{ blocker: viewer, blocked: other }, { blocker: other, blocked: viewer }] });
  if (session) query.session(session);
  if (await query) throw new ApiError(403, 'Messaging is unavailable between these explorers.', 'conversation_blocked');
}
async function memberConversation(id, viewer, session) {
  const query = Conversation.findOne({ _id: id, participants: viewer }); if (session) query.session(session);
  const conversation = await query;
  if (!conversation) throw new ApiError(404, 'Conversation not found.', 'not_found');
  const other = conversation.participants.find((participant) => String(participant) !== String(viewer));
  await assertUnblocked(viewer, other, session);
  return conversation;
}

async function serializeMessage(message, viewer) {
  await message.populate('sender', userFields);
  let sharedPost = null; let sharedSpot = null;
  if (message.sharedPost) {
    try { const post = await getPost(message.sharedPost, viewer); sharedPost = { id: post.id, caption: post.caption, author: post.author, spot: post.spot, media: post.media }; }
    catch (error) { if (error.status !== 404) throw error; }
  }
  if (message.sharedSpot) {
    const spot = await Spot.findOne({ _id: message.sharedSpot, status: 'active' });
    if (spot) {
      try { await assertVisibleAuthor(spot.createdBy, viewer); sharedSpot = { id: spot.id, name: spot.name, address: spot.address, photos: spot.photos.map((photo) => ({ id: String(photo.asset), url: photo.url })), coordinates: { latitude: spot.location.coordinates[1], longitude: spot.location.coordinates[0] } }; }
      catch (error) { if (error.status !== 404) throw error; }
    }
  }
  return { id: String(message._id), conversationId: String(message.conversation), sender: publicAuthor(message.sender), content: message.isDeleted ? 'Message removed' : message.content, isDeleted: message.isDeleted,
    sharedPost, sharedSpot, sharedUnavailable: Boolean((message.sharedPost && !sharedPost) || (message.sharedSpot && !sharedSpot)), sequence: message.sequence, createdAt: message.createdAt, clientMessageId: message.clientMessageId };
}

async function serializeConversation(conversation, viewer) {
  await conversation.populate('participants', userFields);
  const last = conversation.lastMessage ? await Message.findById(conversation.lastMessage) : null;
  const read = conversation.reads?.get(String(viewer)) || 0;
  const unreadCount = await Message.countDocuments({ conversation: conversation._id, sender: { $ne: viewer }, sequence: { $gt: read } });
  return { id: conversation.id, participants: conversation.participants.map(publicAuthor),
    otherParticipant: publicAuthor(conversation.participants.find((participant) => participant.id !== String(viewer))),
    lastMessage: last ? await serializeMessage(last, viewer) : null, unreadCount, updatedAt: conversation.updatedAt };
}

export async function createConversation(viewer, participant) {
  let id;
  await transaction(async (session) => {
    await lockSocialPair(viewer, participant, session); await assertUnblocked(viewer, participant, session);
    const pairKey = [String(viewer), String(participant)].sort().join(':');
    let conversation = await Conversation.findOne({ pairKey }).session(session);
    if (!conversation) [conversation] = await Conversation.create([{ pairKey, participants: [viewer, participant] }], { session });
    id = conversation._id;
  });
  return { conversation: await serializeConversation(await memberConversation(id, viewer), viewer) };
}

export async function listConversations(viewer, query) {
  const filter = { participants: { $eq: viewer, $nin: await blockedUserIds(viewer) } };
  if (query.cursor) {
    try {
      const cursor = JSON.parse(Buffer.from(query.cursor, 'base64url').toString());
      if (!/^[a-f0-9]{24}$/i.test(cursor.id) || !Number.isFinite(Date.parse(cursor.at))) throw new Error();
      filter.$or = [{ updatedAt: { $lt: new Date(cursor.at) } }, { updatedAt: new Date(cursor.at), _id: { $lt: cursor.id } }];
    } catch { throw new ApiError(400, 'Invalid page marker.', 'invalid_cursor'); }
  }
  const results = await Conversation.find(filter).sort({ updatedAt: -1, _id: -1 }).limit(query.limit + 1);
  const page = results.slice(0, query.limit); const last = page.at(-1);
  return { conversations: await Promise.all(page.map((conversation) => serializeConversation(conversation, viewer))),
    nextCursor: results.length > query.limit ? Buffer.from(JSON.stringify({ id: last.id, at: last.updatedAt.toISOString() })).toString('base64url') : null };
}

export async function listMessages(conversationId, viewer, query) {
  const conversation = await memberConversation(conversationId, viewer); const filter = { conversation: conversation._id };
  if (query.cursor) {
    try { const value = Number(Buffer.from(query.cursor, 'base64url').toString()); if (!Number.isSafeInteger(value) || value < 1) throw new Error(); filter.sequence = { $lt: value }; }
    catch { throw new ApiError(400, 'Invalid page marker.', 'invalid_cursor'); }
  }
  const results = await Message.find(filter).sort({ sequence: -1 }).limit(query.limit + 1); const page = results.slice(0, query.limit);
  return { conversation: await serializeConversation(conversation, viewer), messages: await Promise.all(page.map((message) => serializeMessage(message, viewer))),
    nextCursor: results.length > query.limit ? Buffer.from(String(page.at(-1).sequence)).toString('base64url') : null };
}

export async function sendMessage(conversationId, input, viewer) {
  let messageId; let isNew = false;
  await transaction(async (session) => {
    const initial = await memberConversation(conversationId, viewer, session);
    const other = initial.participants.find((participant) => String(participant) !== String(viewer));
    await lockSocialPair(viewer, other, session); await assertUnblocked(viewer, other, session);
    const conversation = await Conversation.findOneAndUpdate({ _id: initial._id, participants: viewer }, { $inc: { revision: 1 } }, { session, returnDocument: 'after', timestamps: false });
    const existing = await Message.findOne({ sender: viewer, clientMessageId: input.clientMessageId }).session(session);
    if (existing) {
      if (String(existing.conversation) !== String(conversation._id) || existing.content !== (input.content || '') || String(existing.sharedPost || '') !== (input.sharedPostId || '') || String(existing.sharedSpot || '') !== (input.sharedSpotId || '')) throw new ApiError(409, 'Use a new message identifier for a different message.', 'message_key_reused');
      messageId = existing._id; isNew = false; return;
    }
    if (input.sharedPostId) {
      const post = await Post.findOne({ _id: input.sharedPostId, status: 'active' }).session(session);
      if (!post || !(await Spot.exists({ _id: post.spot, status: 'active' }).session(session))) throw new ApiError(404, 'That story is no longer available.', 'not_found');
      await assertVisibleAuthor(post.author, viewer, session); await assertVisibleAuthor(post.author, other, session);
    }
    if (input.sharedSpotId) {
      const spot = await Spot.findOne({ _id: input.sharedSpotId, status: 'active' }).session(session);
      if (!spot) throw new ApiError(404, 'That place is no longer available.', 'not_found');
      await assertVisibleAuthor(spot.createdBy, viewer, session); await assertVisibleAuthor(spot.createdBy, other, session);
    }
    const sequence = conversation.nextSequence + 1;
    const [message] = await Message.create([{ conversation: conversation._id, sender: viewer, content: input.content || '', sharedPost: input.sharedPostId || null,
      sharedSpot: input.sharedSpotId || null, clientMessageId: input.clientMessageId, sequence }], { session });
    conversation.nextSequence = sequence; conversation.lastMessage = message._id; await conversation.save({ session });
    messageId = message._id; isNew = true;
    await queueNotification({ recipient: other, sender: viewer, type: 'message', key: `message:${message._id}`, referenceType: 'conversation', referenceId: conversation._id }, session);
  });
  const conversation = await memberConversation(conversationId, viewer);
  if (isNew) {
    for (const participant of conversation.participants) {
      try { const visible = await memberConversation(conversationId, participant); await publishToUser(participant, 'message:new', { message: await serializeMessage(await Message.findById(messageId), participant), conversation: await serializeConversation(visible, participant) }); }
      catch (error) { if (![403, 404].includes(error.status)) console.warn('[realtime] Message is saved; delivery will resume after refresh.'); }
    }
  }
  return { message: await serializeMessage(await Message.findById(messageId), viewer), conversation: await serializeConversation(conversation, viewer) };
}

export async function readConversation(conversationId, viewer, lastReadMessageId) {
  await transaction(async (session) => {
    await memberConversation(conversationId, viewer, session);
    const message = await Message.findOne({ _id: lastReadMessageId, conversation: conversationId }).session(session);
    if (!message) throw new ApiError(400, 'Choose a message in this conversation.', 'invalid_read_marker');
    await Conversation.updateOne({ _id: conversationId, participants: viewer }, { $max: { [`reads.${viewer}`]: message.sequence } }, { session, timestamps: false });
  });
  const conversation = await serializeConversation(await memberConversation(conversationId, viewer), viewer);
  await publishToUser(viewer, 'conversations:read', { conversation });
  return { conversation };
}
