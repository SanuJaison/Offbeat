import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io } from 'socket.io-client';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Spot, SpotNameLock } from '../src/models/Spot.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Post, FeedSnapshot } from '../src/models/Post.js';
import { Comment } from '../src/models/Comment.js';
import { Visit } from '../src/models/Visit.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Interaction, Follow, UserBlock, Report } from '../src/models/Social.js';
import { Collection, CollectionItem } from '../src/models/Collection.js';
import { Conversation, Message } from '../src/models/Conversation.js';
import { Notification } from '../src/models/Notification.js';
import { removeSpotPhoto } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';
import { startRealtime } from '../src/realtime.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const sockets = [];
const name = `community_${suffix} garden`; let base; let origin; let server; let stopRealtime; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}; if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function good(path, options = {}, status = 200) { const result = await api(path, options); assert.equal(result.status, status, `${options.method || 'GET'} ${path}: ${result.data?.code || result.status}`); return result.data?.data; }
async function photo(token) {
  const bytes = await readFile(new URL('../../mobile/assets/icon.png', import.meta.url)); const form = new FormData();
  form.append('photos', new Blob([bytes], { type: 'image/png' }), 'community.png');
  return (await good('/media/photos', { method: 'POST', token, form }, 201)).media[0].id;
}
async function socketFor(token) {
  const socket = io(origin, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true, autoConnect: false }); sockets.push(socket);
  await new Promise((resolve, reject) => { const timeout = setTimeout(() => reject(new Error('Socket connection timed out')), 10000); socket.once('connect', () => { clearTimeout(timeout); resolve(); }); socket.once('connect_error', (error) => { clearTimeout(timeout); reject(error); }); socket.connect(); });
  return socket;
}
const key = () => `message-${randomBytes(12).toString('hex')}`;
try {
  await connectDatabase(); await Promise.all([User, Session, Spot, SpotNameLock, MediaAsset, Post, Comment, Visit, ReputationEvent, Interaction, Follow, UserBlock, Report, Collection, CollectionItem, Conversation, Message, Notification].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); stopRealtime = startRealtime(server);
  origin = `http://127.0.0.1:${server.address().port}`; base = `${origin}/api`;
  for (const role of ['owner', 'peer', 'third']) {
    const result = await good('/auth/register', { method: 'POST', body: { username: `cm_${role}_${suffix}`, email: `cm_${role}_${suffix}@example.com`, displayName: 'Community Check', password: `Offbeat-${suffix}!` } }, 201); users.push(result);
  }
  const [owner, peer, third] = users.map((user) => user.tokens.accessToken); const [ownerId, peerId, thirdId] = users.map((user) => user.user.id);
  const created = await good('/spots', { method: 'POST', token: owner, body: { name, description: 'A quiet garden created only for the scoped community integration checks.', category: 'nature', address: `Community check ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78, mediaIds: [await photo(owner)] } }, 201);
  const spotId = created.spot.id; const postId = (await Post.findOne({ spot: spotId, author: ownerId, type: 'spot', status: 'active' })).id;
  check('Real photo and canonical introduction are ready', Boolean(postId) && created.spot.photos[0].url.startsWith('https://res.cloudinary.com/'));
  const privateCollection = (await good('/collections', { method: 'POST', token: peer, body: { title: `Private ${suffix}` } }, 201)).collection;
  const publicCollection = (await good('/collections', { method: 'POST', token: peer, body: { title: `Public ${suffix}`, visibility: 'public' } }, 201)).collection;
  check('New collections default to private', privateCollection.visibility === 'private' && privateCollection.canEdit);
  check('Private collection identifiers do not grant access', (await api(`/collections/${privateCollection.id}`, { token: owner })).status === 404 && (await api(`/collections/${privateCollection.id}/posts`, { token: third })).status === 404);
  check('Only collection owner can mutate', (await api(`/collections/${publicCollection.id}`, { method: 'PATCH', token: owner, body: { title: 'Changed' } })).status === 404);
  await good(`/collections/${privateCollection.id}/posts`, { method: 'POST', token: peer, body: { postId } });
  check('Private membership does not notify the content author', await Notification.countDocuments({ recipient: ownerId, type: 'collection' }) === 0);
  const membership = await Promise.all([1, 2].map(() => good(`/collections/${publicCollection.id}/posts`, { method: 'POST', token: peer, body: { postId } })));
  check('Concurrent collection membership is idempotent', membership.every((item) => item.collection.postCount === 1) && await CollectionItem.countDocuments({ collection: publicCollection.id, type: 'post' }) === 1);
  const withSpot = (await good(`/collections/${publicCollection.id}/spots`, { method: 'POST', token: peer, body: { spotId } })).collection;
  check('Collections support separate stories and canonical places', withSpot.postCount === 1 && withSpot.spotCount === 1 && Boolean(withSpot.coverImage?.url));
  const ownList = (await good(`/users/me/collections?postId=${postId}`, { token: peer })).collections;
  check('Owner picker returns membership without exposing private collections', ownList.length === 2 && ownList.every((item) => item.containsPost));
  const otherList = (await good(`/users/${peerId}/collections`, { token: owner })).collections;
  check('Other explorers see public collections only', otherList.length === 1 && !('containsPost' in otherList[0]));
  check('Public collection discovery searches real titles', (await good(`/collections?q=${suffix}`)).collections.length === 1);
  check('Collection pages serialize attributed content', (await good(`/collections/${publicCollection.id}/posts`)).posts[0].author.id === ownerId && (await good(`/collections/${publicCollection.id}/spots`)).spots[0].id === spotId);
  await good(`/collections/${publicCollection.id}/posts/${postId}`, { method: 'DELETE', token: peer });
  await good(`/collections/${publicCollection.id}/posts`, { method: 'POST', token: peer, body: { postId } });
  check('Removing and re-adding collection content does not spam notifications', await Notification.countDocuments({ recipient: ownerId, type: 'collection', key: `collection:${publicCollection.id}:post:${postId}` }) === 1);
  const staleCollection = (await good('/collections', { method: 'POST', token: peer, body: { title: 'Capacity recovery' } }, 201)).collection;
  await CollectionItem.insertMany(Array.from({ length: 500 }, () => ({ collection: staleCollection.id, type: 'post', target: new mongoose.Types.ObjectId() })));
  const recovered = await good(`/collections/${staleCollection.id}/posts`, { method: 'POST', token: peer, body: { postId } });
  check('Permanently missing items cannot exhaust invisible collection capacity', recovered.collection.postCount === 1 && await CollectionItem.countDocuments({ collection: staleCollection.id }) === 1);
  await good(`/collections/${staleCollection.id}`, { method: 'DELETE', token: peer }, 204);
  check('Collection deletion also removes its memberships', await CollectionItem.countDocuments({ collection: staleCollection.id }) === 0);

  for (const method of ['POST', 'DELETE', 'POST']) await good(`/users/${ownerId}/follow`, { method, token: peer });
  check('Follow-unfollow-refollow succeeds with one notification', await Notification.countDocuments({ recipient: ownerId, sender: peerId, type: 'follow' }) === 1);
  for (const method of ['POST', 'DELETE', 'POST']) await good(`/posts/${postId}/like`, { method, token: peer });
  check('Like-unlike-relike succeeds with one notification', await Notification.countDocuments({ recipient: ownerId, sender: peerId, type: 'like' }) === 1);
  await good(`/posts/${postId}/helpful`, { method: 'POST', token: peer });
  const comment = (await good(`/posts/${postId}/comments`, { method: 'POST', token: peer, body: { content: `A quiet stop with @${users[2].user.username}.` } }, 201)).comment;
  await good(`/posts/${postId}/comments`, { method: 'POST', token: owner, body: { content: 'Thank you for visiting this garden.', parentCommentId: comment.id } }, 201);
  const experience = (await good('/posts', { method: 'POST', token: peer, body: { spotId, type: 'experience', originalPostId: postId, caption: 'My afternoon experience at this quiet community garden.', mediaIds: [await photo(peer)] } }, 201)).post;
  check('Helpful, comment, reply, mention and linked-experience hooks create notifications', await Notification.exists({ recipient: ownerId, type: 'helpful' }) && await Notification.exists({ recipient: ownerId, type: 'comment' }) && await Notification.exists({ recipient: peerId, type: 'reply' }) && await Notification.exists({ recipient: thirdId, type: 'mention' }) && await Notification.exists({ recipient: ownerId, type: 'experience', referenceId: experience.id }));
  await Promise.all([{ likes: false }, { messages: false }].map((body) => good('/users/me/notification-preferences', { method: 'PATCH', token: owner, body })));
  const prefs = (await good('/users/me/notification-preferences', { token: owner })).preferences;
  check('Concurrent preference changes preserve independent categories', prefs.likes === false && prefs.messages === false && prefs.comments === true);
  await good(`/posts/${postId}/like`, { method: 'POST', token: third });
  check('Disabled categories suppress future notifications without blocking the action', await Notification.countDocuments({ recipient: ownerId, sender: thirdId, type: 'like' }) === 0);
  const notificationPage = await good('/notifications?limit=1', { token: owner });
  const nextNotificationPage = await good(`/notifications?limit=1&cursor=${notificationPage.nextCursor}`, { token: owner });
  check('Notification pagination is stable and includes unread totals', notificationPage.unreadCount > 1 && nextNotificationPage.notifications[0].id !== notificationPage.notifications[0].id);
  check('Notification reads enforce recipient ownership', (await api(`/notifications/${notificationPage.notifications[0].id}/read`, { method: 'PATCH', token: third })).status === 404);
  check('Individual notification reads persist', (await good(`/notifications/${notificationPage.notifications[0].id}/read`, { method: 'PATCH', token: owner })).notification.isRead);
  check('Read-all clears the current unread set', (await good('/notifications/read-all', { method: 'PATCH', token: owner })).unreadCount === 0);
  check('Private preference values never enter public profiles', !('notificationPreferences' in (await good(`/users/${users[0].user.username}`)).user));

  let denied = false; try { await socketFor('not-a-token'); } catch (error) { denied = error.data?.code === 'unauthorized'; }
  check('Realtime handshake rejects invalid credentials', denied);
  const ownerSocket = await socketFor(owner); const peerSocket = await socketFor(peer); const thirdSocket = await socketFor(third);
  const received = { owner: [], peer: [], third: [], notifications: [] };
  ownerSocket.on('message:new', (event) => received.owner.push(event)); peerSocket.on('message:new', (event) => received.peer.push(event)); thirdSocket.on('message:new', (event) => received.third.push(event)); peerSocket.on('notification:new', (event) => received.notifications.push(event));
  thirdSocket.emit('join', `user:${peerId}`); thirdSocket.emit('message:send', { recipient: peerId, content: 'Not a supported write' });
  const [first, second] = await Promise.all([good('/conversations', { method: 'POST', token: owner, body: { participantId: peerId } }, 201), good('/conversations', { method: 'POST', token: peer, body: { participantId: ownerId } }, 201)]);
  const conversationId = first.conversation.id; const path = `/conversations/${conversationId}`;
  check('Opening a direct conversation is idempotent and never sends a message', first.conversation.id === second.conversation.id && first.conversation.lastMessage === null && await Message.countDocuments({ conversation: conversationId }) === 0);
  check('A conversation cannot be created with yourself', (await api('/conversations', { method: 'POST', token: owner, body: { participantId: ownerId } })).status === 400);
  check('Nonmembers cannot read or send direct messages', (await api(`${path}/messages`, { token: third })).status === 404 && (await api(`${path}/messages`, { method: 'POST', token: third, body: { content: 'No access', clientMessageId: key() } })).status === 404);
  const draft = { content: 'A private message for a fellow explorer.', clientMessageId: key() };
  const sends = await Promise.all([1, 2].map(() => good(`${path}/messages`, { method: 'POST', token: owner, body: draft }, 201)));
  await delay(100);
  check('Concurrent message retries create exactly one stored message', sends[0].message.id === sends[1].message.id && await Message.countDocuments({ conversation: conversationId }) === 1);
  check('Messages emit only to authenticated participants', received.owner.length === 1 && received.peer.length === 1 && received.third.length === 0 && received.peer[0].message.sequence === 1);
  check('Message notifications contain no private chat body', received.notifications.some((event) => event.notification.type === 'message') && !(await Notification.findOne({ recipient: peerId, type: 'message' })).body.includes(draft.content));
  const beforeRetry = (await Conversation.findById(conversationId)).updatedAt.getTime();
  await good(`${path}/messages`, { method: 'POST', token: owner, body: draft }, 201);
  check('Retrying an existing message does not reorder the inbox', (await Conversation.findById(conversationId)).updatedAt.getTime() === beforeRetry);
  check('A retry key cannot be reused for a different payload', (await api(`${path}/messages`, { method: 'POST', token: owner, body: { ...draft, content: 'Changed payload' } })).status === 409);
  const shared = await good(`${path}/messages`, { method: 'POST', token: owner, body: { sharedPostId: postId, clientMessageId: key() } }, 201);
  const sharedPlace = await good(`${path}/messages`, { method: 'POST', token: owner, body: { sharedSpotId: spotId, clientMessageId: key() } }, 201);
  check('Shared stories and places retain canonical references and authorship', shared.message.sharedPost.author.id === ownerId && sharedPlace.message.sharedSpot.id === spotId);
  const olderRead = await good(`${path}/read`, { method: 'PATCH', token: peer, body: { lastReadMessageId: sends[0].message.id } });
  check('Reading an older page does not clear messages arriving later', olderRead.conversation.unreadCount === 2);
  const messagePage = await good(`${path}/messages?limit=2`, { token: peer }); const nextMessages = await good(`${path}/messages?limit=2&cursor=${messagePage.nextCursor}`, { token: peer });
  check('Message pages use descending sequence without duplicate boundaries', messagePage.messages.map((message) => message.sequence).join(',') === '3,2' && nextMessages.messages[0].sequence === 1);
  await good(`${path}/read`, { method: 'PATCH', token: peer, body: { lastReadMessageId: sharedPlace.message.id } });
  const backwardRead = await good(`${path}/read`, { method: 'PATCH', token: peer, body: { lastReadMessageId: sends[0].message.id } });
  check('Read markers cannot move backwards', backwardRead.conversation.unreadCount === 0);
  const reply = await good(`${path}/messages`, { method: 'POST', token: peer, body: { content: 'This arrives even with message notifications disabled.', clientMessageId: key() } }, 201);
  check('Message preferences do not suppress delivery or unread state', reply.message.sequence === 4 && (await good('/conversations', { token: owner })).conversations[0].unreadCount === 1 && await Notification.countDocuments({ recipient: ownerId, type: 'message' }) === 0);
  const foreign = (await good('/conversations', { method: 'POST', token: owner, body: { participantId: thirdId } }, 201)).conversation;
  check('Read markers must belong to their own conversation', (await api(`/conversations/${foreign.id}/read`, { method: 'PATCH', token: owner, body: { lastReadMessageId: reply.message.id } })).status === 400);

  const knownNotification = await Notification.findOne({ recipient: ownerId, sender: peerId });
  await good(`/users/${peerId}/block`, { method: 'POST', token: owner });
  check('Bilateral blocks disable message reads and sends', (await api(`${path}/messages`, { token: owner })).status === 403 && (await api(`${path}/messages`, { method: 'POST', token: peer, body: { content: 'Blocked', clientMessageId: key() } })).status === 403);
  check('Blocked conversations disappear from inboxes', !(await good('/conversations', { token: peer })).conversations.some((item) => item.id === conversationId));
  check('Known notification identifiers respect later blocks', (await api(`/notifications/${knownNotification.id}/read`, { method: 'PATCH', token: owner })).status === 404 && !(await good('/notifications', { token: owner })).notifications.some((item) => item.sender?.id === peerId));
  const invisible = (await good(`/collections/${publicCollection.id}`, { token: third })).collection;
  check('Unaffected viewers retain public collection content', invisible.postCount === 1 && invisible.spotCount === 1);
  const ownerHidden = (await good(`/collections/${publicCollection.id}`, { token: peer })).collection;
  check('Visible collection counts and covers exclude blocked content', ownerHidden.postCount === 0 && ownerHidden.spotCount === 0 && ownerHidden.coverImage === null);
  check('Blocked collection owner cannot be accessed by known public ID', (await api(`/collections/${publicCollection.id}`, { token: owner })).status === 404);
  await good(`/users/${peerId}/block`, { method: 'DELETE', token: owner });
  check('Unblocking restores conversation and collection visibility', (await good(`${path}/messages`, { token: peer })).messages.length === 4 && (await good(`/collections/${publicCollection.id}`, { token: peer })).collection.postCount === 1);
  await good(`/posts/${postId}`, { method: 'DELETE', token: owner }, 204);
  const unavailableShare = (await good(`${path}/messages`, { token: peer })).messages.find((message) => message.id === shared.message.id);
  check('Deleted shared content is replaced by an unavailable reference', unavailableShare.sharedPost === null && unavailableShare.sharedUnavailable);
  check('Collection covers and counts follow content deletion', (await good(`/collections/${publicCollection.id}`, { token: peer })).collection.postCount === 0);

  const decoded = jwt.decode(third); const expiring = jwt.sign({ type: 'access', sid: decoded.sid }, env.accessSecret, { subject: thirdId, issuer: 'offbeat-api', audience: 'offbeat-mobile', algorithm: 'HS256', expiresIn: 2 });
  const expiringSocket = await socketFor(expiring); await delay(2200);
  check('Realtime disconnects when the access credential expires', !expiringSocket.connected);
  const rotated = await good('/auth/refresh', { method: 'POST', body: { refreshToken: users[2].tokens.refreshToken } });
  await good('/auth/logout', { method: 'POST', body: { refreshToken: users[2].tokens.refreshToken } }, 204); await delay(100);
  check('Logout racing a refresh revokes the rotated session and active sockets', !thirdSocket.connected && (await api('/auth/me', { token: rotated.tokens.accessToken })).status === 401 && (await api('/auth/refresh', { method: 'POST', body: { refreshToken: rotated.tokens.refreshToken } })).status === 401);
  await good('/auth/logout', { method: 'POST', body: { refreshToken: users[1].tokens.refreshToken } }, 204); await delay(100);
  check('Logout immediately revokes REST access and its realtime connection', !peerSocket.connected && (await api('/auth/me', { token: peer })).status === 401);
  check('Consumed refresh hashes are retained only for logout and bounded', (await Session.findOne({ user: ownerId })).logoutHashes.length <= 8);
} catch (error) {
  console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Community check failed (${error.name}${Number.isInteger(error.code) ? ` ${error.code}` : ''}).`}`);
  if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n')); process.exitCode = 1;
} finally {
  for (const socket of sockets) socket.disconnect();
  const ids = users.map((account) => account.user.id);
  if (ids.length) {
    const assets = await MediaAsset.find({ owner: { $in: ids } }); for (const asset of assets) await removeSpotPhoto(asset).catch(() => { process.exitCode = 1; console.error('Exact community-test media cleanup needs retrying.'); });
    const collections = await Collection.find({ owner: { $in: ids } }).distinct('_id'); const conversations = await Conversation.find({ participants: { $in: ids } }).distinct('_id');
    await CollectionItem.deleteMany({ collection: { $in: collections } }); await Collection.deleteMany({ _id: { $in: collections } });
    await Message.deleteMany({ conversation: { $in: conversations } }); await Conversation.deleteMany({ _id: { $in: conversations } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: ids } }, { sender: { $in: ids } }] });
    await ReputationEvent.deleteMany({ user: { $in: ids } }); await Visit.deleteMany({ user: { $in: ids } }); await Comment.deleteMany({ author: { $in: ids } });
    await Interaction.deleteMany({ user: { $in: ids } }); await Post.deleteMany({ author: { $in: ids } }); await FeedSnapshot.deleteMany({ viewer: { $in: ids } });
    await Follow.deleteMany({ $or: [{ follower: { $in: ids } }, { following: { $in: ids } }] }); await UserBlock.deleteMany({ $or: [{ blocker: { $in: ids } }, { blocked: { $in: ids } }] });
    await Report.deleteMany({ reporter: { $in: ids } }); await MediaAsset.deleteMany({ owner: { $in: ids } }); await Spot.deleteMany({ createdBy: { $in: ids } });
    await SpotNameLock.deleteOne({ _id: normalizeSpotName(name) }); await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
  }
  if (stopRealtime) await stopRealtime(); else if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase();
  console.log(`${passed} Phase5 checks passed; only this run's accounts, community records and media were cleaned up.`);
}
