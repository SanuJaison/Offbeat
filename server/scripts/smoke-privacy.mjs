import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Spot, SpotNameLock } from '../src/models/Spot.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Post } from '../src/models/Post.js';
import { Comment } from '../src/models/Comment.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Visit } from '../src/models/Visit.js';
import { Notification } from '../src/models/Notification.js';
import { Interaction, Follow, UserBlock } from '../src/models/Social.js';
import { removeSpotPhoto } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const name = `privacy_${suffix} garden`;
let server; let base; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}; if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null };
}
try {
  await connectDatabase();
  await Promise.all([User, Session, Spot, SpotNameLock, MediaAsset, Post, Comment, Interaction, Follow, UserBlock, ReputationEvent, Visit, Notification].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); base = `http://127.0.0.1:${server.address().port}/api`;
  for (const role of ['owner', 'peer']) {
    const result = await api('/auth/register', { method: 'POST', body: { username: `pr_${role}_${suffix}`, email: `pr_${role}_${suffix}@example.com`, displayName: 'Privacy Check', password: `Offbeat-${suffix}!` } });
    if (result.data?.data?.user?.id) users.push(result.data.data); assert.equal(result.status, 201, 'Disposable registration succeeds');
  }
  const owner = users[0].tokens.accessToken; const peer = users[1].tokens.accessToken; const ownerId = users[0].user.id; const peerId = users[1].user.id;
  const form = new FormData(); form.append('photos', new Blob([await readFile(new URL('../../mobile/assets/icon.png', import.meta.url))], { type: 'image/png' }), 'privacy-check.png');
  const upload = await api('/media/photos', { method: 'POST', token: owner, form }); assert.equal(upload.status, 201, 'Disposable photo upload succeeds');
  const spot = await api('/spots', { method: 'POST', token: owner, body: { name, description: 'A quiet garden for a scoped privacy regression check.', category: 'nature', address: `Privacy test ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78, mediaIds: [upload.data.data.media[0].id] } }); assert.equal(spot.status, 201);
  const intro = await Post.findOne({ spot: spot.data.data.spot.id, status: 'active', type: 'spot' });
  await api(`/posts/${intro.id}/save`, { method: 'POST', token: peer });
  const own = await api('/auth/me', { token: peer }); check('Owner still sees the actual saved count', own.data.data.user.counts.saved === 1);
  const profile = await api(`/users/${users[1].user.username}`); check('Public profile does not expose saved count', !('saved' in profile.data.data.user.counts));
  const search = await api(`/users/search?q=${users[1].user.username}`); check('User search does not expose saved count', !('saved' in search.data.data.users[0].counts));
  await api(`/users/${ownerId}/follow`, { method: 'POST', token: peer });
  const followers = await api(`/users/${ownerId}/followers`); check('Follower list does not expose saved count', !('saved' in followers.data.data.users[0].counts));
  const first = await api(`/posts/${intro.id}/comments`, { method: 'POST', token: peer, body: { content: 'My first comment to remove after blocking.' } });
  const second = await api(`/posts/${intro.id}/comments`, { method: 'POST', token: peer, body: { content: 'My second comment to remove after parent deletion.' } });
  await api(`/users/${peerId}/block`, { method: 'POST', token: owner });
  check('Block still hides parent post from the commenter', (await api(`/posts/${intro.id}`, { token: peer })).status === 404);
  check('Comment owner can delete despite the parent author’s block', (await api(`/comments/${first.data.data.comment.id}`, { method: 'DELETE', token: peer })).status === 204);
  const tombstone = (await api(`/posts/${intro.id}/comments`)).data.data.comments.find((comment) => comment.id === first.data.data.comment.id);
  check('Deleted content is removed for other viewers too', tombstone.isDeleted && tombstone.content === '' && tombstone.author === null);
  check('Blocked deletion decrements comment count once', (await Post.findById(intro._id)).counts.comments === 1);
  check('Parent author still cannot delete someone else’s comment', (await api(`/comments/${second.data.data.comment.id}`, { method: 'DELETE', token: owner })).status === 403);
  await api(`/posts/${intro.id}`, { method: 'DELETE', token: owner });
  check('Comment owner can delete after parent post deletion', (await api(`/comments/${second.data.data.comment.id}`, { method: 'DELETE', token: peer })).status === 204);
  check('Repeated deletion remains idempotent', (await api(`/comments/${second.data.data.comment.id}`, { method: 'DELETE', token: peer })).status === 204 && (await Post.findById(intro._id)).counts.comments === 0);
} catch (error) { console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Privacy check failed (${error.name}).`}`); process.exitCode = 1; }
finally {
  const ids = users.map((account) => account.user.id);
  if (ids.length) {
    const assets = await MediaAsset.find({ owner: { $in: ids } }); for (const asset of assets) await removeSpotPhoto(asset).catch(() => { process.exitCode = 1; console.error('Exact privacy-test media cleanup needs retrying.'); });
    await Interaction.deleteMany({ user: { $in: ids } }); await Comment.deleteMany({ author: { $in: ids } }); await Post.deleteMany({ author: { $in: ids } });
    await ReputationEvent.deleteMany({ user: { $in: ids } }); await Visit.deleteMany({ user: { $in: ids } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: ids } }, { sender: { $in: ids } }] });
    await Follow.deleteMany({ $or: [{ follower: { $in: ids } }, { following: { $in: ids } }] }); await UserBlock.deleteMany({ $or: [{ blocker: { $in: ids } }, { blocked: { $in: ids } }] });
    await MediaAsset.deleteMany({ owner: { $in: ids } }); await Spot.deleteMany({ createdBy: { $in: ids } }); await SpotNameLock.deleteOne({ _id: normalizeSpotName(name) });
    await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
  }
  if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase();
  console.log(`${passed} targeted privacy checks passed; exact test records and media cleaned up.`);
}
