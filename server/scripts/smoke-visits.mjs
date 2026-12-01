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
import { Visit } from '../src/models/Visit.js';
import { Notification } from '../src/models/Notification.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Interaction, Follow, UserBlock } from '../src/models/Social.js';
import { removeSpotPhoto } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const spots = []; const names = [];
let server; let base; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}; if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function photos(token, count) {
  const bytes = await readFile(new URL('../../mobile/assets/icon.png', import.meta.url)); const form = new FormData();
  for (let index = 0; index < count; index++) form.append('photos', new Blob([bytes], { type: 'image/png' }), `visit${index}.png`);
  const result = await api('/media/photos', { method: 'POST', token, form }); assert.equal(result.status, 201, 'Disposable photo uploads succeed'); return result.data.data.media.map((photo) => photo.id);
}
const score = async (token) => (await api('/users/me/reputation', { token })).data.data.score;
try {
  await connectDatabase(); await Promise.all([User, Session, Spot, SpotNameLock, MediaAsset, Post, Visit, ReputationEvent, Interaction, Follow, UserBlock, Notification].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); base = `http://127.0.0.1:${server.address().port}/api`;
  for (const role of ['owner', 'peer']) {
    const result = await api('/auth/register', { method: 'POST', body: { username: `vp_${role}_${suffix}`, email: `vp_${role}_${suffix}@example.com`, displayName: 'Visits Check', password: `Offbeat-${suffix}!` } });
    if (result.data?.data?.user?.id) users.push(result.data.data); assert.equal(result.status, 201);
  }
  const owner = users[0].tokens.accessToken; const peer = users[1].tokens.accessToken; const ownerId = users[0].user.id; const peerId = users[1].user.id;
  const policy = (await api('/reputation/policy')).data.data.policy;
  check('Policy explains scores, ranks, caps and privacy', policy.scores.length === 5 && policy.ranks.length === 5 && policy.checkIn.maxDistanceMeters === 150 && policy.limits.contributionPostsPerDay === 3);
  const ownerPhotos = await photos(owner, 6);
  for (let index = 0; index < 4; index++) {
    const name = `visits_${suffix} garden ${index}`; names.push(name);
    const created = await api('/spots', { method: 'POST', token: owner, body: { name, description: 'A peaceful garden for a carefully scoped visit and reputation check.', category: 'nature', address: `Visit test ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78 + index * 0.01, mediaIds: index === 0 ? ownerPhotos.slice(0, 3) : [ownerPhotos[index + 2]] } });
    assert.equal(created.status, 201); spots.push(created.data.data.spot);
    if (index === 0) check('Original publication earns10 and no more than2 photos earn points', await score(owner) === 14);
  }
  const intros = await Promise.all(spots.map((spot) => Post.findOne({ spot: spot.id, type: 'spot', status: 'active' })));
  check('Only the first3 daily published contributions earn base/photo points', await score(owner) === 38 && await ReputationEvent.countDocuments({ user: ownerId, kind: 'spot' }) === 3);
  const initialLedger = (await api('/users/me/reputation', { token: owner })).data.data;
  check('Ranks and badges reflect distinct contributions', initialLedger.rank === 'Contributor' && initialLedger.badges.includes('hidden-gem-hunter') && initialLedger.badges.includes('nature-lover'));
  check('Public reputation omits private event history', !('events' in (await api(`/users/${ownerId}/reputation`)).data.data));
  for (const intro of intros) await api(`/posts/${intro.id}/helpful`, { method: 'POST', token: peer });
  check('One voter-author pair can award at most3 helpful credits daily', await score(owner) === 44 && await ReputationEvent.countDocuments({ user: ownerId, kind: 'helpful', actor: peerId }) === 3);
  await api(`/posts/${intros[0].id}/helpful`, { method: 'DELETE', token: peer });
  check('Removing helpful votes reverses their points', await score(owner) === 42);
  await Promise.all([1, 2].map(() => api(`/posts/${intros[0].id}/helpful`, { method: 'POST', token: peer })));
  check('Re-adding a vote restores one award without farming', await score(owner) === 44 && await ReputationEvent.countDocuments({ key: `helpful:${intros[0].id}:${peerId}` }) === 1);
  check('Self-helpful votes cannot earn reputation', (await api(`/posts/${intros[0].id}/helpful`, { method: 'POST', token: owner })).status === 400);
  await api(`/posts/${intros[0].id}/like`, { method: 'POST', token: peer }); await api(`/users/${ownerId}/follow`, { method: 'POST', token: peer });
  check('Likes and follows award no points', await score(owner) === 44);
  await api(`/posts/${intros[0].id}`, { method: 'PATCH', token: owner, body: { mediaIds: [ownerPhotos[0]] } });
  check('Removing a credited photo reverses its bonus', await score(owner) === 42);
  await api(`/posts/${intros[0].id}`, { method: 'PATCH', token: owner, body: { mediaIds: ownerPhotos.slice(0, 3) } });
  check('Replacing photos cannot exceed the per-post bonus', await score(owner) === 44);
  const spotId = spots[0].id;
  const unverified = await api('/visits', { method: 'POST', token: peer, body: { spotId } });
  check('A visit can be recorded without GPS or points', unverified.status === 201 && unverified.data.data.visit.verificationStatus === 'unverified' && await score(peer) === 0);
  const visitId = unverified.data.data.visit.id;
  const repeated = await api('/visits', { method: 'POST', token: peer, body: { spotId } });
  check('Repeated same-day visit records are idempotent', repeated.data.data.alreadyRecorded && repeated.data.data.visit.id === visitId);
  const fix = () => ({ spotId, latitude: 11.2588, longitude: 75.78, accuracy: 10, timestamp: Date.now() });
  check('Distant location readings are rejected', (await api('/visits/check-in', { method: 'POST', token: peer, body: { ...fix(), latitude: 12 } })).data.code === 'location_too_far');
  check('Stale readings are rejected', (await api('/visits/check-in', { method: 'POST', token: peer, body: { ...fix(), timestamp: Date.now() - 121000 } })).data.code === 'location_stale');
  check('Inaccurate readings are rejected', (await api('/visits/check-in', { method: 'POST', token: peer, body: { ...fix(), accuracy: 101 } })).data.code === 'location_inaccurate');
  check('Future readings are rejected', (await api('/visits/check-in', { method: 'POST', token: peer, body: { ...fix(), timestamp: Date.now() + 30000 } })).data.code === 'location_stale');
  const confirmed = await api('/visits/check-in', { method: 'POST', token: peer, body: fix() });
  check('Nearby fresh confirmation upgrades the same visit', confirmed.status === 201 && confirmed.data.data.visit.id === visitId && confirmed.data.data.visit.verificationStatus === 'location-confirmed' && await score(peer) === 5);
  await Promise.all([1, 2].map(() => api('/visits/check-in', { method: 'POST', token: peer, body: fix() })));
  check('Concurrent confirmations award first-visit points once', await score(peer) === 5 && await Visit.countDocuments({ user: peerId, spot: spotId }) === 1 && await ReputationEvent.countDocuments({ user: peerId, kind: 'confirmed_visit' }) === 1);
  check('Confirmed place coordinates cannot be moved to transfer evidence', (await api(`/spots/${spotId}`, { method: 'PATCH', token: owner, body: { latitude: 40, longitude: 20 } })).data.code === 'spot_location_locked');
  check('Clients cannot inject verification or arbitrary points', (await api('/visits', { method: 'POST', token: peer, body: { spotId, verificationStatus: 'location-confirmed', points: 99 } })).status === 400);
  check('A visit cannot link another author’s post', (await api('/visits', { method: 'POST', token: peer, body: { spotId, linkedPostId: intros[0].id } })).data.code === 'invalid_linked_post');
  const peerPhoto = (await photos(peer, 1))[0];
  const experience = await api('/posts', { method: 'POST', token: peer, body: { spotId, type: 'experience', caption: 'My own confirmed visit to this garden was a peaceful afternoon.', mediaIds: [peerPhoto], visitId, originalPostId: intros[0].id } });
  check('Own visit evidence links safely into a new experience', experience.status === 201 && experience.data.data.post.visitStatus === 'location-confirmed' && experience.data.data.post.visitId === visitId && await score(peer) === 12);
  const experienceId = experience.data.data.post.id;
  check('Public story dates do not reveal the exact GPS timestamp', experience.data.data.post.visitDate.endsWith('T12:00:00.000Z'));
  check('Private visit IDs are hidden from other viewers', (await api(`/posts/${experienceId}`, { token: owner })).data.data.post.visitId === null);
  check('Evidence-linked story dates cannot be changed to another day', (await api(`/posts/${experienceId}`, { method: 'PATCH', token: peer, body: { visitDate: '2020-01-01' } })).data.code === 'visit_date_mismatch');
  check('Another author cannot attach a private visit', (await api('/posts', { method: 'POST', token: owner, body: { spotId, type: 'recommendation', caption: 'Trying to attach a different explorer’s private visit.', visitId } })).data.code === 'invalid_visit');
  const stored = await Visit.findById(visitId).lean();
  check('Raw GPS coordinates, accuracy and observation timestamp are never stored', ['latitude', 'longitude', 'coordinates', 'accuracy', 'timestamp'].every((key) => !(key in stored)));
  const history = await api('/users/me/visits', { token: peer });
  check('Private history omits raw proof and exact spot coordinates', !JSON.stringify(history.data).includes('coordinates') && !JSON.stringify(history.data).includes('accuracy') && !JSON.stringify(history.data).includes('distanceBucket'));
  check('Other users cannot read someone’s visit history', (await api(`/users/${peerId}/visits`, { token: owner })).status === 403);
  const overview = (await api(`/spots/${spotId}/visits`)).data.data;
  check('Public spot visits expose aggregate counts and only voluntary story references', overview.summary.confirmedVisits === 1 && overview.summary.uniqueVisitors === 1 && overview.experiences[0].postId === experienceId && !JSON.stringify(overview).includes('visitedAt'));
  const publicRep = (await api(`/users/${peerId}/reputation`)).data.data;
  check('Public reputation includes no private visit events', publicRep.score === 12 && !('events' in publicRep));
  const ledgerPage = (await api('/users/me/reputation?limit=1', { token: peer })).data.data;
  const nextLedger = (await api(`/users/me/reputation?limit=1&cursor=${ledgerPage.nextCursor}`, { token: peer })).data.data;
  check('Private reputation audit is paginated without duplicates', ledgerPage.events[0].id !== nextLedger.events[0].id);
  // Shift only this disposable fixture to simulate returning on a later UTC day.
  const yesterday = new Date(Date.now() - 86400000); const priorDay = yesterday.toISOString().slice(0, 10);
  await Visit.updateOne({ _id: visitId, user: peerId }, { $set: { day: priorDay, visitedAt: yesterday } });
  await Post.updateOne({ _id: experienceId, author: peerId }, { $set: { visitDate: new Date(`${priorDay}T12:00:00.000Z`) } });
  const returning = await api('/visits/check-in', { method: 'POST', token: peer, body: fix() });
  check('Returning on another day records history but cannot farm first-place points', returning.status === 201 && returning.data.data.visit.id !== visitId && await score(peer) === 12 && await ReputationEvent.countDocuments({ user: peerId, kind: 'confirmed_visit' }) === 1);
  const visitPage = (await api('/users/me/visits?limit=1', { token: peer })).data.data;
  const visitNext = (await api(`/users/me/visits?limit=1&cursor=${visitPage.nextCursor}`, { token: peer })).data.data;
  check('Visit history uses stable pagination', visitPage.visits[0].id !== visitNext.visits[0].id);
  await api(`/posts/${experienceId}`, { method: 'DELETE', token: peer });
  check('Deleting experience reverses publication/photo points but retains independent visit evidence', await score(peer) === 5 && (await Visit.findById(visitId)).linkedPost === null);
  await api(`/posts/${intros[0].id}`, { method: 'DELETE', token: owner });
  check('Deleting an introduction reverses its base, photo and helpful awards', await score(owner) === 28 && await ReputationEvent.countDocuments({ post: intros[0]._id, active: true }) === 0);
  check('Visit history prevents delete/recreate point farming', (await api(`/spots/${spotId}`, { method: 'DELETE', token: owner })).data.code === 'spot_has_visits');
  const extraPhoto = (await photos(owner, 1))[0]; const extraName = `visits_${suffix} after deletion`; names.push(extraName);
  await api('/spots', { method: 'POST', token: owner, body: { name: extraName, description: 'Another disposable place created after removing a credited introduction.', category: 'nature', address: `Visit test ${suffix}, other location`, latitude: 11.2588, longitude: 75.85, mediaIds: [extraPhoto] } });
  check('Deleting a post does not free its consumed daily award allowance', await score(owner) === 28);
  const finalLedger = (await api('/users/me/reputation?limit=50', { token: owner })).data.data;
  check('Reversals remain in the audit with their original points', finalLedger.events.some((event) => !event.active && event.points > 0 && event.reversedAt && event.reversalReason === 'Post removed'));
} catch (error) { console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Visits check failed (${error.name}${Number.isInteger(error.code) ? ` ${error.code}` : ''}).`}`); if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n')); process.exitCode = 1; }
finally {
  const ids = users.map((account) => account.user.id);
  if (ids.length) {
    const assets = await MediaAsset.find({ owner: { $in: ids } }); for (const asset of assets) await removeSpotPhoto(asset).catch(() => { process.exitCode = 1; console.error('Exact visits-test media cleanup needs retrying.'); });
    await ReputationEvent.deleteMany({ user: { $in: ids } }); await Visit.deleteMany({ user: { $in: ids } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: ids } }, { sender: { $in: ids } }] });
    await Interaction.deleteMany({ user: { $in: ids } }); await Post.deleteMany({ author: { $in: ids } });
    await Follow.deleteMany({ $or: [{ follower: { $in: ids } }, { following: { $in: ids } }] }); await UserBlock.deleteMany({ $or: [{ blocker: { $in: ids } }, { blocked: { $in: ids } }] });
    await MediaAsset.deleteMany({ owner: { $in: ids } }); await Spot.deleteMany({ createdBy: { $in: ids } }); await SpotNameLock.deleteMany({ _id: { $in: names.map(normalizeSpotName) } });
    await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
  }
  if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase();
  console.log(`${passed} Phase4 checks passed; exact test users, visits, events, posts, spots and media cleaned up.`);
}
