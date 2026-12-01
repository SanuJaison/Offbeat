import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Spot, SpotNameLock } from '../src/models/Spot.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Post, FeedSnapshot } from '../src/models/Post.js';
import { Comment } from '../src/models/Comment.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Visit } from '../src/models/Visit.js';
import { Notification } from '../src/models/Notification.js';
import { Interaction, Follow, UserBlock, Report } from '../src/models/Social.js';
import { removeSpotPhoto } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const name = `social_${suffix} garden`;
let server; let base; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null };
}
function imageBytes() {
  const chunk = (name, data) => { const content = Buffer.concat([Buffer.from(name), data]); let crc = 0xffffffff; for (const byte of content) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } const size = Buffer.alloc(4); size.writeUInt32BE(data.length); const sum = Buffer.alloc(4); sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0); return Buffer.concat([size, content, sum]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 36, 92, 70, 255]))), chunk('IEND', Buffer.alloc(0))]);
}
async function photo(token) { const form = new FormData(); form.append('photos', new Blob([imageBytes()], { type: 'image/png' }), 'social.png'); const result = await api('/media/photos', { method: 'POST', token, form }); check('Test photo stored in Cloudinary', result.status === 201); return result.data.data.media[0].id; }
try {
  await connectDatabase();
  await Promise.all([User, Session, Spot, SpotNameLock, MediaAsset, Post, FeedSnapshot, Comment, Interaction, Follow, UserBlock, Report, ReputationEvent, Visit, Notification].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); base = `http://127.0.0.1:${server.address().port}/api`;
  for (const role of ['owner', 'peer']) { const result = await api('/auth/register', { method: 'POST', body: { username: `soc_${role}_${suffix}`, email: `soc_${role}_${suffix}@example.com`, displayName: 'Social Check', password: `Offbeat-${suffix}!` } }); if (result.data?.data?.user?.id) users.push(result.data.data); check(`${role} account created`, result.status === 201); }
  const owner = users[0].tokens.accessToken; const peer = users[1].tokens.accessToken; const ownerId = users[0].user.id; const peerId = users[1].user.id;
  const ownerPhoto = await photo(owner); const peerPhoto = await photo(peer);
  const createdSpot = await api('/spots', { method: 'POST', token: owner, body: { name, description: 'A quiet garden with a reading bench and lovely trees.', category: 'nature', address: `Test ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78, mediaIds: [ownerPhoto], moods: ['peaceful'] } });
  check('Spot creation succeeds with automatic introduction', createdSpot.status === 201);
  const spotId = createdSpot.data.data.spot.id;
  const introduced = await Post.findOne({ spot: spotId, type: 'spot', status: 'active' });
  check('Introduction and owner count are atomic', Boolean(introduced) && (await User.findById(ownerId)).counts.posts === 1);
  const introId = String(introduced._id);
  check('Canonical photos are protected by both references', String((await MediaAsset.findById(ownerPhoto)).attachedPost) === introId);
  check('An introduction cannot be duplicated', (await api('/posts', { method: 'POST', token: owner, body: { spotId, type: 'spot', caption: 'Trying to introduce this place again.' } })).status === 409);
  check('Other users cannot claim the introduction', (await api('/posts', { method: 'POST', token: peer, body: { spotId, type: 'spot', caption: 'Trying to introduce this place again.' } })).status === 403);
  check('Experiences require a real owned photo', (await api('/posts', { method: 'POST', token: peer, body: { spotId, type: 'experience', caption: 'A really lovely and peaceful visit.' } })).status === 400);
  const experience = await api('/posts', { method: 'POST', token: peer, body: { spotId, type: 'experience', caption: 'I visited this lovely garden and enjoyed the quiet.', mediaIds: [peerPhoto], originalPostId: introId, visitDate: '2025-12-01', moods: ['peaceful'], tags: ['quiet'] } });
  check('Linked experience publishes without GPS verification', experience.status === 201 && experience.data.data.post.visitStatus === 'unverified' && experience.data.data.post.originalPost.author.id === ownerId);
  const experienceId = experience.data.data.post.id;
  check('Experience counter is separate from total posts', (await User.findById(peerId)).counts.experiences === 1 && (await User.findById(peerId)).counts.posts === 1);
  check('Posts omit private email and credentials', !('email' in experience.data.data.post.author) && !('passwordHash' in experience.data.data.post.author));
  check('Only authors may edit posts', (await api(`/posts/${experienceId}`, { method: 'PATCH', token: owner, body: { caption: 'Unauthorized change to someone else’s story.' } })).status === 403);
  const edited = await api(`/posts/${experienceId}`, { method: 'PATCH', token: peer, body: { caption: 'Updated honest notes from a lovely afternoon.' } });
  check('Caption-only edits retain media and moods', edited.status === 200 && edited.data.data.post.media.length === 1 && edited.data.data.post.moods[0] === 'peaceful');
  check('Clients cannot claim verified visits', (await api(`/posts/${experienceId}`, { method: 'PATCH', token: peer, body: { visitStatus: 'verified' } })).status === 400);
  const votes = await Promise.all([1, 2, 3].map(() => api(`/posts/${introId}/like`, { method: 'POST', token: peer })));
  check('Concurrent duplicate likes count once', votes.every((result) => result.status === 200) && (await Post.findById(introId)).counts.likes === 1);
  check('Helpful self-votes are prohibited', (await api(`/posts/${introId}/helpful`, { method: 'POST', token: owner })).status === 400);
  check('Helpful votes persist', (await api(`/posts/${introId}/helpful`, { method: 'POST', token: peer })).data.data.post.viewer.helpful === true);
  await api(`/posts/${introId}/save`, { method: 'POST', token: peer }); await api(`/posts/${introId}/save`, { method: 'POST', token: peer });
  check('Saving is idempotent and updates own saved count', (await User.findById(peerId)).counts.saved === 1 && (await Post.findById(introId)).counts.saves === 1);
  check('Saved feed requires authentication', (await api('/posts/feed?saved=true')).status === 401);
  check('Saved feed cannot request another owner', (await api(`/posts/feed?saved=true&authorId=${ownerId}`, { token: peer })).status === 403);
  const saved = await api('/posts/feed?saved=true', { token: peer }); check('Own saved feed contains the saved reference', saved.data.data.posts.some((post) => post.id === introId));
  const rootComment = await api(`/posts/${introId}/comments`, { method: 'POST', token: owner, body: { content: 'The best time is early morning.' } }); const commentId = rootComment.data.data.comment.id;
  const reply = await api(`/posts/${introId}/comments`, { method: 'POST', token: peer, body: { content: 'Thank you for the tip!', parentCommentId: commentId } });
  const nested = await api(`/posts/${introId}/comments`, { method: 'POST', token: owner, body: { content: 'You are welcome.', parentCommentId: reply.data.data.comment.id } });
  check('Threaded replies preserve parents and depth', rootComment.status === 201 && reply.data.data.comment.depth === 1 && nested.data.data.comment.depth === 2);
  check('Excessively deep replies are rejected', (await api(`/posts/${introId}/comments`, { method: 'POST', token: peer, body: { content: 'One more nested reply', parentCommentId: nested.data.data.comment.id } })).data.code === 'thread_depth');
  check('Cross-post parent comments are rejected', (await api(`/posts/${experienceId}/comments`, { method: 'POST', token: peer, body: { content: 'Wrong parent', parentCommentId: commentId } })).status === 400);
  await Promise.all([1, 2].map(() => api(`/comments/${commentId}/like`, { method: 'POST', token: peer })));
  check('Comment likes are unique', (await Comment.findById(commentId)).likeCount === 1);
  check('Only comment authors can delete', (await api(`/comments/${commentId}`, { method: 'DELETE', token: peer })).status === 403);
  await api(`/comments/${commentId}`, { method: 'DELETE', token: owner });
  const comments = await api(`/posts/${introId}/comments`);
  check('Deleted parent stays as tombstone with replies intact', comments.data.data.comments.length === 3 && comments.data.data.comments[0].isDeleted && comments.data.data.comments[0].content === '' && comments.data.data.comments[0].author === null);
  check('Comment counter excludes deleted comments', (await Post.findById(introId)).counts.comments === 2);
  await Promise.all([1, 2, 3].map(() => api(`/users/${ownerId}/follow`, { method: 'POST', token: peer })));
  const social = await api(`/users/${ownerId}/social`, { token: peer }); check('Concurrent follows count exactly once', social.data.data.isFollowing && social.data.data.followerCount === 1 && (await User.findById(peerId)).followingCount === 1);
  check('Following yourself is rejected', (await api(`/users/${peerId}/follow`, { method: 'POST', token: peer })).status === 400);
  check('Follower list returns public profiles', (await api(`/users/${ownerId}/followers`)).data.data.users[0].id === peerId);
  check('User search reads actual profiles', (await api(`/users/search?q=soc_owner_${suffix}`)).data.data.users[0].id === ownerId);
  const extraIds = [];
  for (const number of [1, 2]) { const extra = await api('/posts', { method: 'POST', token: owner, body: { spotId, type: 'recommendation', caption: `A helpful recommendation number ${number} for this garden.` } }); check('Text recommendation publishes', extra.status === 201); extraIds.push(extra.data.data.post.id); }
  const firstPage = await api(`/posts/feed?source=following&spotId=${spotId}&limit=1`, { token: peer });
  check('Following feed uses followed contributors', firstPage.data.data.posts.length === 1 && firstPage.data.data.posts[0].author.id === ownerId && Boolean(firstPage.data.data.nextCursor));
  const nextPage = await api(`/posts/feed?source=following&spotId=${spotId}&limit=1&cursor=${firstPage.data.data.nextCursor}`, { token: peer });
  check('Feed snapshots paginate without duplicate posts', nextPage.data.data.posts[0].id !== firstPage.data.data.posts[0].id);
  check('A feed cursor cannot be borrowed by another user', (await api(`/posts/feed?source=following&spotId=${spotId}&limit=1&cursor=${firstPage.data.data.nextCursor}`, { token: owner })).status === 400);
  await api(`/posts/${extraIds[0]}/hide`, { method: 'POST', token: peer });
  check('Hidden posts leave discovery', !(await api(`/posts/feed?spotId=${spotId}`, { token: peer })).data.data.posts.some((post) => post.id === extraIds[0]));
  await api(`/posts/${extraIds[0]}/hide`, { method: 'DELETE', token: peer });
  const reported = await api('/reports', { method: 'POST', token: peer, body: { targetType: 'post', targetId: introId, reason: 'misleading', description: 'Integration test report, safe to remove.' } });
  const repeatReport = await api('/reports', { method: 'POST', token: peer, body: { targetType: 'post', targetId: introId, reason: 'misleading' } });
  check('Repeated reports reuse one audit record', reported.status === 201 && reported.data.data.report.id === repeatReport.data.data.report.id);
  await api(`/users/${ownerId}/block`, { method: 'POST', token: peer });
  check('Block breaks follows and updates both counters', (await User.findById(ownerId)).followerCount === 0 && (await User.findById(peerId)).followingCount === 0);
  check('Blocked users are available in the reversible management list', (await api('/users/me/blocked', { token: peer })).data.data.users.some((user) => user.id === ownerId));
  check('Blocking hides post detail in both directions', (await api(`/posts/${introId}`, { token: peer })).status === 404 && (await api(`/posts/${experienceId}`, { token: owner })).status === 404);
  check('Existing feed snapshots recheck blocks and follow changes', (await api(`/posts/feed?source=following&spotId=${spotId}&limit=1&cursor=${firstPage.data.data.nextCursor}`, { token: peer })).data.data.posts.length === 0);
  check('Blocked users cannot follow again', (await api(`/users/${ownerId}/follow`, { method: 'POST', token: peer })).status === 403);
  await api(`/users/${ownerId}/block`, { method: 'DELETE', token: peer });
  check('Unblocking restores access without refollowing', (await api(`/posts/${introId}`, { token: peer })).status === 200 && !(await api(`/users/${ownerId}/social`, { token: peer })).data.data.isFollowing);
  check('Community stories prevent canonical place deletion', (await api(`/spots/${spotId}`, { method: 'DELETE', token: owner })).data.code === 'spot_has_posts');
  check('Other authors cannot delete posts', (await api(`/posts/${experienceId}`, { method: 'DELETE', token: owner })).status === 403);
  await api(`/posts/${experienceId}`, { method: 'DELETE', token: peer });
  check('Own post deletion updates counters and media ownership', (await User.findById(peerId)).counts.experiences === 0 && (await MediaAsset.findById(peerPhoto)).attachedPost === null);
  await api(`/posts/${introId}`, { method: 'DELETE', token: owner });
  check('Deleting a saved post clears saved counters', (await User.findById(peerId)).counts.saved === 0);
  check('Canonical photo stays protected after introduction deletion', (await api(`/media/${ownerPhoto}`, { method: 'DELETE', token: owner })).status === 409);
  check('Deleted posts leave public detail', (await api(`/posts/${introId}`)).status === 404);
} catch (error) {
  console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Phase3 check failed (${error.name}${Number.isInteger(error.code) ? ` ${error.code}` : ''}).`}`);
  if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n'));
  process.exitCode = 1;
} finally {
  const ids = users.map((account) => account.user.id);
  if (ids.length) {
    const posts = await Post.find({ author: { $in: ids } }).select('_id'); const postIds = posts.map((post) => post._id);
    const comments = await Comment.find({ author: { $in: ids } }).select('_id');
    const assets = await MediaAsset.find({ owner: { $in: ids } });
    for (const asset of assets) await removeSpotPhoto(asset).catch(() => { console.error('Exact social test photo cleanup needs retrying.'); process.exitCode = 1; });
    await Interaction.deleteMany({ $or: [{ user: { $in: ids } }, { targetId: { $in: [...postIds, ...comments.map((comment) => comment._id)] } }] });
    await Comment.deleteMany({ author: { $in: ids } }); await Post.deleteMany({ author: { $in: ids } });
    await ReputationEvent.deleteMany({ user: { $in: ids } }); await Visit.deleteMany({ user: { $in: ids } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: ids } }, { sender: { $in: ids } }] });
    await Follow.deleteMany({ $or: [{ follower: { $in: ids } }, { following: { $in: ids } }] });
    await UserBlock.deleteMany({ $or: [{ blocker: { $in: ids } }, { blocked: { $in: ids } }] });
    await Report.deleteMany({ reporter: { $in: ids } }); await FeedSnapshot.deleteMany({ viewer: { $in: ids } });
    await MediaAsset.deleteMany({ owner: { $in: ids } }); await Spot.deleteMany({ createdBy: { $in: ids } });
    await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
    await SpotNameLock.deleteOne({ _id: normalizeSpotName(name) });
  }
  if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase();
  console.log(`${passed} Phase3 checks passed; only this run's exact test records and media were cleaned up.`);
}
