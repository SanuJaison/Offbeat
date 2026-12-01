import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import app from '../src/app.js';
import { env, mediaConfigured } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Spot, SpotNameLock, serializeSpot } from '../src/models/Spot.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Post } from '../src/models/Post.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { Visit } from '../src/models/Visit.js';
import { Notification } from '../src/models/Notification.js';
import { removeSpotPhoto } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName) || !mediaConfigured) throw new Error('Use a development fresh/test database with Cloudinary configured.');
const suffix = randomBytes(5).toString('hex');
const userIds = [];
const names = [`smoke_${suffix} garden`, `smoke_${suffix} lookout`];
let server; let base; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(90000) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
function imageBytes() {
  const chunk = (name, data) => {
    const content = Buffer.concat([Buffer.from(name), data]); let crc = 0xffffffff;
    for (const byte of content) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    const size = Buffer.alloc(4); size.writeUInt32BE(data.length); const sum = Buffer.alloc(4); sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([size, content, sum]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 36, 92, 70, 255]))), chunk('IEND', Buffer.alloc(0))]);
}
function photosForm(count = 1, bytes = imageBytes()) { const form = new FormData(); for (let index = 0; index < count; index++) form.append('photos', new Blob([bytes], { type: 'image/png' }), `photo${index}.png`); return form; }

try {
  await connectDatabase();
  await Promise.all([User.init(), Session.init(), Spot.init(), SpotNameLock.init(), MediaAsset.init(), Post.init(), ReputationEvent.init(), Visit.init(), Notification.init()]);
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  const accounts = [];
  for (const role of ['owner', 'other']) {
    const result = await api('/auth/register', { method: 'POST', body: { username: `sp_${role}_${suffix}`, email: `sp_${role}_${suffix}@example.com`, displayName: 'Spot Test Explorer', password: `Offbeat-${suffix}!` } });
    if (result.data?.data?.user?.id) userIds.push(result.data.data.user.id);
    check(`${role} test account created`, result.status === 201);
    accounts.push(result.data.data);
  }
  const token = accounts[0].tokens.accessToken; const other = accounts[1].tokens.accessToken;
  const catalog = (await api('/catalog')).data.data;
  check('Catalog includes price and setting choices', catalog.priceRanges.length === 4 && catalog.settings.length === 3);
  check('Media upload requires authentication', (await api('/media/photos', { method: 'POST', form: photosForm() })).status === 401);
  check('Fake image is rejected before upload', (await api('/media/photos', { method: 'POST', token, form: photosForm(1, Buffer.from('not an actual photograph')) })).status === 400);
  check('More than six photos are rejected', (await api('/media/photos', { method: 'POST', token, form: photosForm(7) })).status === 400);
  const upload = await api('/media/photos', { method: 'POST', token, form: photosForm(3) });
  check('Three actual images upload to Cloudinary', upload.status === 201 && upload.data.data.media.length === 3 && upload.data.data.media.every((image) => image.url.startsWith('https://res.cloudinary.com/')));
  const mediaIds = upload.data.data.media.map((image) => image.id);
  const spotInput = { name: names[0], description: 'A peaceful test garden with a pleasant view for reading.', category: 'nature', address: `Integration test ${suffix}, Kozhikode`, latitude: 11.2588, longitude: 75.78, mediaIds: [mediaIds[0]], moods: ['peaceful', 'solo'], priceRange: 'free', setting: 'outdoor', amenities: ['Benches'], activities: ['Reading'], bestTime: 'Early morning', tips: 'Please leave no litter.' };
  check('Creating spots requires authentication', (await api('/spots', { method: 'POST', body: spotInput })).status === 401);
  check('Other users cannot attach your media', (await api('/spots', { method: 'POST', token: other, body: spotInput })).data.code === 'invalid_media');
  check('Other users cannot delete your staged media', (await api(`/media/${mediaIds[0]}`, { method: 'DELETE', token: other })).status === 404);
  const concurrent = await Promise.all([1, 2].map(() => api('/spots', { method: 'POST', token, body: spotInput })));
  check('Concurrent introductions create one canonical spot', concurrent.filter((result) => result.status === 201).length === 1 && concurrent.filter((result) => result.status === 409).length === 1);
  const first = concurrent.find((result) => result.status === 201).data.data.spot;
  check('Canonical conflict links to the existing spot', concurrent.find((result) => result.status === 409).data.meta.existingSpotId === first.id);
  check('Coordinates retain correct longitude/latitude order', first.coordinates.latitude === spotInput.latitude && first.coordinates.longitude === spotInput.longitude);
  check('Place author is public and private email stays hidden', first.createdBy.id === userIds[0] && !('email' in first.createdBy));
  const nearbyDuplicate = await api('/spots', { method: 'POST', token, body: { ...spotInput, name: `${names[0].toUpperCase()}!`, longitude: 75.7801, mediaIds: [mediaIds[2]] } });
  check('Normalized nearby duplicates are rejected', nearbyDuplicate.status === 409 && nearbyDuplicate.data.meta.existingSpotId === first.id);
  check('Failed duplicate leaves staged media unattached', (await MediaAsset.findById(mediaIds[2])).attachedSpot === null);
  const secondResult = await api('/spots', { method: 'POST', token, body: { ...spotInput, name: names[1], longitude: 75.7815, mediaIds: [mediaIds[1]], priceRange: 'budget', setting: 'both' } });
  check('A distinct place can be created', secondResult.status === 201);
  const second = secondResult.data.data.spot;
  const list = await api(`/spots?q=${suffix}&limit=1`);
  const next = await api(`/spots?q=${suffix}&limit=1&cursor=${list.data.data.nextCursor}`);
  check('Keyset pagination returns both spots without duplicates', list.data.data.spots.length === 1 && next.data.data.spots.length === 1 && list.data.data.spots[0].id !== next.data.data.spots[0].id && next.data.data.nextCursor === null);
  const filtered = await api(`/spots?q=${suffix}&category=nature&moods=peaceful,solo&priceRange=free&setting=outdoor`);
  check('Search/category/mood/budget/setting filters combine', filtered.data.data.spots.length === 1 && filtered.data.data.spots[0].id === first.id);
  const nearby = await api(`/spots/nearby?q=${suffix}&lat=11.2588&lng=75.78&radiusKm=1&limit=1`);
  const nearbyNext = await api(`/spots/nearby?q=${suffix}&lat=11.2588&lng=75.78&radiusKm=1&limit=1&cursor=${nearby.data.data.nextCursor}`);
  check('Nearby sorting and cursor pagination preserve distance order', nearby.data.data.spots[0].id === first.id && nearbyNext.data.data.spots[0].id === second.id && nearbyNext.data.data.spots[0].distanceKm > 0);
  check('Small radius excludes farther spots', (await api(`/spots/nearby?q=${suffix}&lat=11.2588&lng=75.78&radiusKm=0.05`)).data.data.spots.length === 1);
  check('Invalid coordinates are rejected', (await api('/spots?lat=91&lng=75')).status === 400);
  check('Nearby needs explicit coordinates', (await api('/spots/nearby')).status === 400);
  check('Invalid cursor is rejected', (await api('/spots?cursor=not-a-cursor')).status === 400);
  check('Search escapes regex metacharacters', (await api('/spots?q=%5B')).status === 200);
  check('Invalid spot identifiers fail safely', (await api('/spots/not-an-id')).status === 400);
  check('Only creator can edit the spot', (await api(`/spots/${first.id}`, { method: 'PATCH', token: other, body: { tips: 'Cannot change this.' } })).status === 403);
  const updated = await api(`/spots/${first.id}`, { method: 'PATCH', token, body: { tips: 'Updated tip only.' } });
  check('PATCH updates requested fields without resetting metadata', updated.status === 200 && updated.data.data.spot.tips === 'Updated tip only.' && updated.data.data.spot.moods.length === 2 && updated.data.data.spot.priceRange === 'free' && updated.data.data.spot.setting === 'outdoor' && updated.data.data.spot.amenities[0] === 'Benches');
  check('Attached media cannot be deleted directly', (await api(`/media/${mediaIds[0]}`, { method: 'DELETE', token })).status === 409);
  check('Staged unused media can be removed', (await api(`/media/${mediaIds[2]}`, { method: 'DELETE', token })).status === 204 && !(await MediaAsset.exists({ _id: mediaIds[2] })));
  check('Only creator can remove the spot', (await api(`/spots/${first.id}`, { method: 'DELETE', token: other })).status === 403);
  const introduction = await Post.findOne({ spot: first.id, type: 'spot', status: 'active' });
  if (introduction) await api(`/posts/${introduction.id}`, { method: 'DELETE', token });
  check('Creator can soft-delete the spot', (await api(`/spots/${first.id}`, { method: 'DELETE', token })).status === 204 && (await Spot.findById(first.id)).status === 'deleted');
  check('Deleted spot is hidden from public detail', (await api(`/spots/${first.id}`)).status === 404);
  check('Deleted spot is hidden from public discovery', (await api(`/spots?q=${suffix}`)).data.data.spots.length === 1);
} catch (error) {
  console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Phase2 check failed (${error.name}${Number.isInteger(error.code) ? ` ${error.code}` : ''}).`}`);
  if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n'));
  process.exitCode = 1;
} finally {
  if (userIds.length) {
    const assets = await MediaAsset.find({ owner: { $in: userIds } });
    for (const asset of assets) await removeSpotPhoto(asset).catch(() => { console.error('Exact test photo cleanup needs retrying.'); process.exitCode = 1; });
    await MediaAsset.deleteMany({ owner: { $in: userIds } });
    await Post.deleteMany({ author: { $in: userIds } });
    await ReputationEvent.deleteMany({ user: { $in: userIds } });
    await Notification.deleteMany({ $or: [{ recipient: { $in: userIds } }, { sender: { $in: userIds } }] });
    await Visit.deleteMany({ user: { $in: userIds } });
    await Spot.deleteMany({ createdBy: { $in: userIds } });
    await Session.deleteMany({ user: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
    await SpotNameLock.deleteMany({ _id: { $in: names.map(normalizeSpotName) } });
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
  console.log(`${passed} Phase2 checks passed; only this run's exact test accounts, spots and media were cleaned up.`);
}
