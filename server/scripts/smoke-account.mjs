import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { io } from 'socket.io-client';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Spot, SpotNameLock } from '../src/models/Spot.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { MediaCleanup } from '../src/models/MediaCleanup.js';
import { Post, FeedSnapshot } from '../src/models/Post.js';
import { Comment } from '../src/models/Comment.js';
import { Visit } from '../src/models/Visit.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Interaction, Follow, UserBlock, Report } from '../src/models/Social.js';
import { Collection, CollectionItem } from '../src/models/Collection.js';
import { Conversation, Message } from '../src/models/Conversation.js';
import { Notification } from '../src/models/Notification.js';
import { removeSpotPhoto, removeAvatar } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';
import { startRealtime } from '../src/realtime.js';
import { runMediaCleanup, managedAsset } from '../src/services/media-cleanup.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const name = `deletion_${suffix} garden`; const ownedCloudIds = []; const sockets = [];
const password = `Offbeat-${suffix}!`; let server; let stopRealtime; let base; let origin; let passed = 0; let avatar;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}; if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function good(path, options = {}, status = 200) { const result = await api(path, options); assert.equal(result.status, status, `${options.method || 'GET'} ${path}: ${result.data?.code || result.status}`); return result.data?.data; }
async function photo(token) { const form = new FormData(); form.append('photos', new Blob([await readFile(new URL('../../mobile/assets/icon.png', import.meta.url))], { type: 'image/png' }), 'account.png'); return (await good('/media/photos', { method: 'POST', token, form }, 201)).media[0].id; }
try {
  await connectDatabase(); await Promise.all([User, Session, Spot, SpotNameLock, MediaAsset, MediaCleanup, Post, Comment, Visit, ReputationEvent, Interaction, Follow, UserBlock, Report, Collection, CollectionItem, Conversation, Message, Notification].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); stopRealtime = startRealtime(server);
  origin = `http://127.0.0.1:${server.address().port}`; base = `${origin}/api`;
  for (const role of ['owner', 'peer']) users.push(await good('/auth/register', { method: 'POST', body: { username: `del_${role}_${suffix}`, email: `del_${role}_${suffix}@example.com`, displayName: 'Deletion Check', password } }, 201));
  const [owner, peer] = users.map((user) => user.tokens.accessToken); const [ownerId, peerId] = users.map((user) => user.user.id);
  const spot = (await good('/spots', { method: 'POST', token: owner, body: { name, description: 'A shared garden whose canonical identity must survive its contributor leaving.', category: 'nature', address: `Deletion check ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78, mediaIds: [await photo(owner)] } }, 201)).spot;
  const introduction = await Post.findOne({ spot: spot.id, author: ownerId, type: 'spot' });
  const experience = (await good('/posts', { method: 'POST', token: peer, body: { type: 'experience', spotId: spot.id, originalPostId: introduction.id, caption: 'A separate explorer’s own experience and photos must remain available.', mediaIds: [await photo(peer)] } }, 201)).post;
  const ownComment = (await good(`/posts/${experience.id}/comments`, { method: 'POST', token: owner, body: { content: 'A comment that will be removed when this account leaves.' } }, 201)).comment;
  const peerReply = (await good(`/posts/${experience.id}/comments`, { method: 'POST', token: peer, body: { content: 'This reply remains with the shared community story.', parentCommentId: ownComment.id } }, 201)).comment;
  await good(`/posts/${experience.id}/like`, { method: 'POST', token: owner }); await good(`/posts/${experience.id}/helpful`, { method: 'POST', token: owner }); await good(`/posts/${experience.id}/save`, { method: 'POST', token: owner });
  await good(`/posts/${introduction.id}/save`, { method: 'POST', token: peer }); await good(`/comments/${peerReply.id}/like`, { method: 'POST', token: owner });
  await good(`/users/${peerId}/follow`, { method: 'POST', token: owner }); await good(`/users/${ownerId}/follow`, { method: 'POST', token: peer });
  const privateCollection = (await good('/collections', { method: 'POST', token: owner, body: { title: 'Private places' } }, 201)).collection;
  await good(`/collections/${privateCollection.id}/posts`, { method: 'POST', token: owner, body: { postId: experience.id } });
  const peerCollection = (await good('/collections', { method: 'POST', token: peer, body: { title: 'Shared places', visibility: 'public' } }, 201)).collection;
  await good(`/collections/${peerCollection.id}/posts`, { method: 'POST', token: peer, body: { postId: introduction.id } }); await good(`/collections/${peerCollection.id}/spots`, { method: 'POST', token: peer, body: { spotId: spot.id } });
  await good('/visits', { method: 'POST', token: owner, body: { spotId: spot.id } }, 201); await good('/visits', { method: 'POST', token: peer, body: { spotId: spot.id } }, 201);
  const conversation = (await good('/conversations', { method: 'POST', token: owner, body: { participantId: peerId } }, 201)).conversation;
  const outgoing = (await good(`/conversations/${conversation.id}/messages`, { method: 'POST', token: owner, body: { content: 'A private message to erase.', sharedPostId: experience.id, clientMessageId: `delete-message-${suffix}` } }, 201)).message;
  const incoming = (await good(`/conversations/${conversation.id}/messages`, { method: 'POST', token: peer, body: { content: 'The sender keeps this message.', clientMessageId: `retained-message-${suffix}` } }, 201)).message;
  const avatarForm = new FormData(); avatarForm.append('avatar', new Blob([await readFile(new URL('../../mobile/assets/icon.png', import.meta.url))], { type: 'image/png' }), 'avatar.png');
  avatar = (await good('/users/me/avatar', { method: 'POST', token: owner, form: avatarForm }, 201)).user.avatar;
  ownedCloudIds.push(avatar.publicId, ...(await MediaAsset.find({ owner: ownerId })).map((asset) => asset.publicId));
  const extra = await good('/auth/login', { method: 'POST', body: { email: users[0].user.email, password } });
  const socket = io(origin, { auth: { token: owner }, transports: ['websocket'], reconnection: false }); sockets.push(socket);
  await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('Socket timeout')), 10000); socket.once('connect', () => { clearTimeout(timer); resolve(); }); socket.once('connect_error', reject); });
  check('Authenticated mutations release their account leases', (await User.findById(ownerId).select('+mutationLeases')).mutationLeases.length === 0);
  check('Password confirmation is required and does not change the account', (await api('/users/me', { method: 'DELETE', token: owner, body: {} })).status === 400 && (await api('/users/me', { method: 'DELETE', token: owner, body: { password: 'incorrect password' } })).data.code === 'invalid_credentials' && Boolean(await User.exists({ _id: ownerId })));
  check('Deletion cannot target another account through body injection', (await api('/users/me', { method: 'DELETE', token: owner, body: { password, userId: peerId } })).status === 400);
  await User.updateOne({ _id: ownerId }, { $push: { mutationLeases: { id: 'simulated-active-upload', expiresAt: new Date(Date.now() + 60000) } } });
  check('Deletion refuses an active concurrent write without partially deleting', (await api('/users/me', { method: 'DELETE', token: owner, body: { password } })).data.code === 'account_busy' && await Session.countDocuments({ user: ownerId }) === 2 && await Post.exists({ _id: introduction._id }));
  await User.updateOne({ _id: ownerId, 'mutationLeases.id': 'simulated-active-upload' }, { $set: { 'mutationLeases.$.expiresAt': new Date(Date.now() - 1000) } });
  const peerBefore = (await good('/users/me/reputation', { token: peer })).score;
  const deleting = await Promise.all([api('/users/me', { method: 'DELETE', token: owner, body: { password } }), api('/auth/refresh', { method: 'POST', body: { refreshToken: extra.tokens.refreshToken } })]);
  check('An expired crashed-process lease does not prevent deletion', deleting[0].status === 204);
  await delay(100);
  check('All account sessions and realtime access are revoked', await Session.countDocuments({ user: ownerId }) === 0 && !socket.connected && (await api('/auth/me', { token: owner })).status === 401 && (await api('/auth/me', { token: extra.tokens.accessToken })).status === 401);
  if (deleting[1].status === 200) check('Refresh racing deletion cannot leave a reusable credential', (await api('/auth/me', { token: deleting[1].data.data.tokens.accessToken })).status === 401); else check('Refresh racing deletion rejects the inactive account', deleting[1].status === 401);
  check('The account identity, email and password record are physically removed', await User.countDocuments({ $or: [{ _id: ownerId }, { email: users[0].user.email }, { username: users[0].user.username }] }) === 0);
  check('Removed credentials cannot log in or refresh', (await api('/auth/login', { method: 'POST', body: { email: users[0].user.email, password } })).status === 401 && (await api('/auth/refresh', { method: 'POST', body: { refreshToken: users[0].tokens.refreshToken } })).status === 401);
  check('Concurrent or late writes cannot recreate deleted profile data', (await api('/users/me', { method: 'PATCH', token: owner, body: { bio: 'Cannot return' } })).status === 401 && (await api('/collections', { method: 'POST', token: owner, body: { title: 'Cannot return' } })).status === 401);
  check('Public profile and owned stories are removed', (await api(`/users/${users[0].user.username}`)).status === 404 && (await api(`/posts/${introduction.id}`)).status === 404);
  check('Private account data and interactions are removed', await Visit.countDocuments({ user: ownerId }) === 0 && await Collection.countDocuments({ owner: ownerId }) === 0 && await CollectionItem.countDocuments({ collection: privateCollection.id }) === 0 && await Interaction.countDocuments({ user: ownerId }) === 0 && await ReputationEvent.countDocuments({ user: ownerId }) === 0 && await Notification.countDocuments({ $or: [{ sender: ownerId }, { recipient: ownerId }] }) === 0);
  const retainedSpot = (await good(`/spots/${spot.id}`)).spot;
  check('Canonical place identity survives without creator identity or deleted photos', retainedSpot.name === name && retainedSpot.createdBy === null && retainedSpot.photos.length === 0);
  const retainedExperience = (await good(`/posts/${experience.id}`, { token: peer })).post;
  check('Another explorer’s experience and media remain intact', retainedExperience.author.id === peerId && retainedExperience.media.length === 1 && retainedExperience.originalPost === null && await MediaAsset.countDocuments({ owner: peerId }) === 1);
  check('Canonical community totals preserve surviving contributions', (await Spot.findById(spot.id)).communityPostCount === 1 && await Visit.countDocuments({ user: peerId, spot: spot.id }) === 1);
  const comments = (await good(`/posts/${experience.id}/comments`, { token: peer })).comments;
  const tombstone = comments.find((comment) => comment.id === ownComment.id);
  check('Own comments become anonymous placeholders while replies survive', tombstone.isDeleted && tombstone.content === '' && tombstone.author === null && comments.find((comment) => comment.id === peerReply.id).content === 'This reply remains with the shared community story.');
  check('Reaction and comment counters are corrected', retainedExperience.counts.likes === 0 && retainedExperience.counts.helpful === 0 && retainedExperience.counts.saves === 0 && retainedExperience.counts.comments === 1 && (await Comment.findById(peerReply.id)).likeCount === 0);
  const peerProfile = (await good('/auth/me', { token: peer })).user;
  check('Follow and saved counters on surviving accounts are corrected', peerProfile.followerCount === 0 && peerProfile.followingCount === 0 && peerProfile.counts.saved === 0);
  check('Helpful awards from the removed account are reversed', (await good('/users/me/reputation', { token: peer })).score === peerBefore - 2 && await ReputationEvent.countDocuments({ actor: ownerId }) === 0);
  const retainedCollection = (await good(`/collections/${peerCollection.id}`, { token: peer })).collection;
  check('Other explorers’ collections retain the canonical place', retainedCollection.spotCount === 1 && retainedCollection.postCount === 0);
  const messages = (await good(`/conversations/${conversation.id}/messages`, { token: peer })).messages;
  const removedMessage = messages.find((message) => message.id === outgoing.id);
  check('Sent messages lose identity, text and attachments but preserve a thread placeholder', removedMessage.isDeleted && removedMessage.sender === null && removedMessage.content === 'Message removed' && removedMessage.sharedPost === null);
  check('Messages authored by the surviving explorer remain', messages.find((message) => message.id === incoming.id).content === 'The sender keeps this message.');
  check('New messages cannot be sent to a deleted account', (await api(`/conversations/${conversation.id}/messages`, { method: 'POST', token: peer, body: { content: 'No recipient exists', clientMessageId: `after-deletion-${suffix}` } })).status === 404);
  const jobs = await MediaCleanup.find({ publicId: { $in: ownedCloudIds } });
  check('Owned Cloudinary assets have durable cleanup jobs after account deletion', jobs.length === ownedCloudIds.length && await MediaAsset.countDocuments({ owner: ownerId }) === 0);
  check('Cleanup refuses assets outside the managed upload namespace', !managedAsset('legacy/avatar') && !managedAsset('offbeat/fresh/photos/another-project'));
  const jobId = jobs[0]._id;
  for (let attempt = 0; attempt < 5; attempt++) { await MediaCleanup.updateOne({ _id: jobId }, { $set: { nextAttemptAt: new Date(0) } }); await runMediaCleanup({ limit: 1, onlyIds: [jobId], destroy: async () => { throw new Error('Simulated provider outage'); } }); }
  const failed = await MediaCleanup.findById(jobId);
  check('Provider failures retain bounded retryable jobs without reversing deletion', failed.state === 'failed' && failed.attempts === 5 && !(await User.exists({ _id: ownerId })));
  await MediaCleanup.updateOne({ _id: jobId }, { $set: { state: 'pending', attempts: 0, nextAttemptAt: new Date(0) } });
  const cleaned = await runMediaCleanup({ limit: 10, onlyIds: jobs.map((job) => job._id) });
  check('Retrying exact cleanup jobs removes real Cloudinary assets', cleaned.removed === jobs.length && await MediaCleanup.countDocuments({ publicId: { $in: ownedCloudIds } }) === 0);
} catch (error) {
  console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Account check failed (${error.name}${Number.isInteger(error.code) ? ` ${error.code}` : ''}).`}`);
  if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n')); process.exitCode = 1;
} finally {
  for (const socket of sockets) socket.disconnect();
  const ids = users.map((account) => account.user.id);
  if (ids.length) {
    for (const asset of await MediaAsset.find({ owner: { $in: ids } })) await removeSpotPhoto(asset).catch(() => { process.exitCode = 1; console.error('Exact account-test photo cleanup needs retrying.'); });
    if (avatar) await removeAvatar(avatar).catch(() => { process.exitCode = 1; });
    for (const publicId of ownedCloudIds.filter((id) => id.includes('/photos/'))) await removeSpotPhoto({ publicId }).catch(() => { process.exitCode = 1; });
    await MediaCleanup.deleteMany({ publicId: { $in: ownedCloudIds } });
    const collections = await Collection.find({ owner: { $in: ids } }).distinct('_id'); const conversations = await Conversation.find({ participants: { $in: ids } }).distinct('_id'); const spots = await Spot.find({ normalizedName: normalizeSpotName(name) }).distinct('_id');
    const posts = await Post.find({ $or: [{ author: { $in: ids } }, { spot: { $in: spots } }] }).distinct('_id');
    await CollectionItem.deleteMany({ collection: { $in: collections } }); await Collection.deleteMany({ _id: { $in: collections } }); await Message.deleteMany({ conversation: { $in: conversations } }); await Conversation.deleteMany({ _id: { $in: conversations } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: ids } }, { sender: { $in: ids } }] }); await ReputationEvent.deleteMany({ user: { $in: ids } }); await Visit.deleteMany({ user: { $in: ids } });
    await Comment.deleteMany({ $or: [{ author: { $in: ids } }, { post: { $in: posts } }] }); await Interaction.deleteMany({ user: { $in: ids } }); await Post.deleteMany({ _id: { $in: posts } }); await FeedSnapshot.deleteMany({ viewer: { $in: ids } });
    await Follow.deleteMany({ $or: [{ follower: { $in: ids } }, { following: { $in: ids } }] }); await UserBlock.deleteMany({ $or: [{ blocker: { $in: ids } }, { blocked: { $in: ids } }] }); await Report.deleteMany({ reporter: { $in: ids } });
    await MediaAsset.deleteMany({ owner: { $in: ids } }); await Spot.deleteMany({ _id: { $in: spots } }); await SpotNameLock.deleteOne({ _id: normalizeSpotName(name) }); await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
  }
  if (stopRealtime) await stopRealtime(); else if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase();
  console.log(`${passed} Phase6 account checks passed; exact disposable fixtures and assets cleaned up.`);
}
