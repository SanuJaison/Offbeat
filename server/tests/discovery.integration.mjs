// Explicit integration run against an isolated test database; never the app DB.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Post, FeedSnapshot } from '../src/models/Post.js';
import { Spot } from '../src/models/Spot.js';
import { Follow, Interaction, UserBlock } from '../src/models/Social.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { feed, getPost, setReaction } from '../src/services/posts.js';
import { mapDiscovery } from '../src/services/map-discovery.js';
import { setBlock } from '../src/services/social.js';
import { deleteAccount } from '../src/services/delete-account.js';
import { loginAccount } from '../src/services/auth.js';
import { feedSchema } from '../src/validators/posts.js';
import { mapQuerySchema } from '../src/validators/spots.js';

if (env.production || env.databaseName !== 'offbeat_test') throw new Error('Set MONGODB_DB_NAME=offbeat_test and NODE_ENV=test for this isolated suite.');
const suffix = randomBytes(5).toString('hex');
const userIds = Array.from({ length: 9 }, () => new mongoose.Types.ObjectId());
const spotIds = Array.from({ length: 5 }, () => new mongoose.Types.ObjectId());
const postIds = []; const snapshots = [];
let server; let checks = 0;
const check = (name, condition) => { assert.ok(condition, name); checks++; console.log(`PASS ${name}`); };
const fq = (query = {}) => feedSchema.parse(query);
const mq = (query = {}) => mapQuerySchema.parse(query);
async function page(query, user) {
  const result = await feed(fq(query), user);
  if (result.nextCursor) snapshots.push(JSON.parse(Buffer.from(result.nextCursor, 'base64url').toString()).id);
  return result;
}
try {
  await connectDatabase();
  await Promise.all([User, Post, Spot, FeedSnapshot, Interaction, Follow, UserBlock, Session].map((model) => model.init()));
  const password = `Fixture-${suffix}!`;
  const passwordHash = await bcrypt.hash(password, 10);
  const users = await User.create(userIds.map((_id, index) => ({ _id, username: `disco${index}_${suffix}`, email: `disco${index}_${suffix}@example.invalid`, displayName: `Discovery Fixture ${index}`, passwordHash })));
  const [viewer, author, reposter, blocked] = users;
  const credit = { author: 'Fixture photographer', title: 'Fixture photo', sourceUrl: 'https://example.invalid/photo', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  const photo = { asset: new mongoose.Types.ObjectId(), url: 'https://example.invalid/fixture.jpg', width: 100, height: 100, credit };
  await Spot.create(spotIds.map((_id, index) => ({ _id, name: `Discovery ${suffix} ${index}`, normalizedName: `discovery ${suffix} ${index}`, description: 'A temporary integration fixture, removed after testing.', address: `${suffix} Test Area`, category: index === 1 ? 'shopping' : 'nature', location: { type: 'Point', coordinates: index === 3 ? [179.8, 0] : index === 4 ? [-179.8, 0] : [76 + index * 0.01, 10] }, photos: [photo], createdBy: author._id, moods: ['peaceful'], priceRange: 'budget', setting: 'outdoor' })));
  const makePost = async (owner, place = spotIds[0]) => {
    const post = await Post.create({ author: owner._id, spot: place, type: 'recommendation', caption: `Discovery ${suffix} helpful fixture story.`, media: [photo], moods: ['peaceful'], tags: ['walk'], createdAt: new Date('2026-12-01T10:00:00Z') });
    postIds.push(post._id); return post;
  };
  const primary = await makePost(author);
  for (const person of users.slice(2)) await makePost(person);
  for (let index = 0; index < 5; index++) await makePost(author);
  const different = await makePost(author, spotIds[1]);
  await makePost(author, spotIds[3]); await makePost(author, spotIds[4]);

  const allMap = await mapDiscovery(mq({ q: suffix }), viewer._id);
  const main = allMap.spots.find((spot) => spot.id === String(spotIds[0]));
  check('map excludes a canonical place with no posts', !allMap.spots.some((spot) => spot.id === String(spotIds[2])));
  check('map caps avatars while preserving exact visible author/post totals', main.authors.length === 6 && main.authorCount === 8 && main.postCount === 13);
  check('map avatar refs are real posts authored at that exact place', (await Promise.all(main.authors.map((person) => Post.exists({ _id: person.postId, author: person.id, spot: main.id, status: 'active' })))).every(Boolean));
  check('map photos preserve attribution', main.photos[0].credit.sourceUrl === credit.sourceUrl);
  const across = await mapDiscovery(mq({ q: suffix, west: '170', east: '-170', south: '-5', north: '5' }), viewer._id);
  check('map bounds cross the date line without including India', across.spots.length === 2 && across.spots.every((spot) => Math.abs(spot.coordinates.longitude) > 170));
  const nearby = await mapDiscovery(mq({ q: suffix, lat: '10', lng: '76', radiusKm: '2', limit: '1' }), viewer._id);
  check('nearby map response is bounded with a truncation flag', nearby.spots.length === 1 && nearby.truncated);

  const related = await page({ relatedTo: String(primary._id), q: suffix, seed: 'related-test' }, viewer);
  check('related reader starts with the selected post', related.posts[0].id === String(primary._id));
  check('same-place stories precede a different-category story', related.posts.findIndex((post) => post.id === String(different._id)) > 1);
  check('post media preserve attribution and omit private profile fields', related.posts[0].media[0].credit.author === credit.author && !('email' in related.posts[0].author));
  const first = await page({ q: suffix, seed: 'refresh-first', limit: '2' }, viewer);
  const second = await page({ q: suffix, seed: 'refresh-first', limit: '2', cursor: first.nextCursor }, viewer);
  const repeat = await page({ q: suffix, seed: 'refresh-first', limit: '2', cursor: first.nextCursor }, viewer);
  check('snapshot pagination is stable and has no duplicate first-page posts', JSON.stringify(second.posts.map((post) => post.id)) === JSON.stringify(repeat.posts.map((post) => post.id)) && !second.posts.some((post) => first.posts.some((previous) => previous.id === post.id)));
  await assert.rejects(() => page({ q: suffix, seed: 'changed', cursor: first.nextCursor }, viewer), (error) => error.code === 'invalid_cursor'); checks++;
  const refreshed = await page({ q: suffix, seed: 'refresh-second', limit: '20' }, viewer);
  const original = await page({ q: suffix, seed: 'refresh-first', limit: '20' }, viewer);
  check('refresh changes the order among equally relevant stories', JSON.stringify(refreshed.posts.map((post) => post.id)) !== JSON.stringify(original.posts.map((post) => post.id)));

  const before = await User.findById(reposter._id);
  await Promise.all([1, 2, 3].map(() => setReaction(primary._id, reposter._id, 'repost', true)));
  const reposted = await getPost(primary._id, reposter._id);
  check('concurrent repost retries create one record and one count', reposted.counts.reposts === 1 && reposted.viewer.reposted && await Interaction.countDocuments({ user: reposter._id, targetId: primary._id, type: 'repost' }) === 1);
  const after = await User.findById(reposter._id);
  check('reposting retains original author and awards no contribution reputation', reposted.author.id === String(author._id) && after.reputationScore === before.reputationScore && after.counts.posts === before.counts.posts && await ReputationEvent.countDocuments({ user: reposter._id }) === 0);
  const profile = await page({ repostedBy: String(reposter._id) }, viewer);
  check('profile repost feed exposes canonical post and reposter context', profile.posts.some((post) => post.id === String(primary._id) && post.repostedBy?.id === String(reposter._id)));
  await Follow.create({ follower: viewer._id, following: reposter._id });
  const followed = await page({ source: 'following' }, viewer);
  check('following includes a followed person reposting an unfollowed author', followed.posts.some((post) => post.id === String(primary._id)));
  await setReaction(primary._id, viewer._id, 'hide', true);
  check('hiding removes a repost from following', !(await page({ source: 'following' }, viewer)).posts.some((post) => post.id === String(primary._id)));
  const hiddenMap = await mapDiscovery(mq({ q: suffix }), viewer._id);
  check('hidden posts do not appear as map avatar targets', !hiddenMap.spots.flatMap((spot) => spot.authors).some((person) => person.postId === String(primary._id)));
  await setReaction(primary._id, viewer._id, 'hide', false);
  await setBlock(viewer._id, blocked._id, true);
  const privateMap = await mapDiscovery(mq({ q: suffix }), viewer._id);
  check('map author avatars and visible totals respect blocks', privateMap.spots.find((spot) => spot.id === String(spotIds[0])).authorCount === 7 && !privateMap.spots.flatMap((spot) => spot.authors).some((person) => person.id === String(blocked._id)));
  await setBlock(viewer._id, author._id, true);
  check('blocked original authors are not exposed through reposts', !(await page({ repostedBy: String(reposter._id) }, viewer)).posts.some((post) => post.id === String(primary._id)));
  await assert.rejects(() => setReaction(primary._id, viewer._id, 'repost', true), (error) => error.status === 404); checks++;
  await setBlock(viewer._id, author._id, false);
  await setReaction(primary._id, reposter._id, 'repost', false);
  await setReaction(primary._id, reposter._id, 'repost', false);
  check('unrepost retries remove the profile reference without negative counts', (await getPost(primary._id, reposter._id)).counts.reposts === 0 && (await page({ repostedBy: String(reposter._id) }, viewer)).posts.length === 0);
  await setReaction(primary._id, reposter._id, 'repost', true);
  await deleteAccount(reposter._id, password);
  check('account deletion repairs repost counts and removes actor references', (await getPost(primary._id, viewer._id)).counts.reposts === 0 && await Interaction.countDocuments({ user: reposter._id }) === 0);

  await User.updateOne({ _id: users[8]._id }, { $set: { seedBatch: `fixture-${suffix}` } });
  await assert.rejects(() => loginAccount({ email: `disco8_${suffix}@example.invalid`, password }), (error) => error.code === 'invalid_credentials'); checks++;
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const apiMap = await fetch(`${base}/spots/map?q=${suffix}`);
  check('public map route is registered before the spot-id route', apiMap.status === 200 && (await apiMap.json()).data.spots.length > 0);
  check('reposting requires authentication', (await fetch(`${base}/posts/${primary._id}/repost`, { method: 'POST' })).status === 401);
  console.log(`Completed ${checks} discovery integration checks.`);
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) {
    await Interaction.deleteMany({ $or: [{ user: { $in: userIds } }, { targetId: { $in: postIds } }] });
    await Follow.deleteMany({ $or: [{ follower: { $in: userIds } }, { following: { $in: userIds } }] });
    await UserBlock.deleteMany({ $or: [{ blocker: { $in: userIds } }, { blocked: { $in: userIds } }] });
    await FeedSnapshot.deleteMany({ $or: [{ viewer: { $in: userIds } }, { _id: { $in: snapshots } }, { ids: { $in: postIds } }] });
    await Session.deleteMany({ user: { $in: userIds } });
    await ReputationEvent.deleteMany({ user: { $in: userIds } });
    await Post.deleteMany({ _id: { $in: postIds } });
    await Spot.deleteMany({ _id: { $in: spotIds } });
    await User.deleteMany({ _id: { $in: userIds } });
    console.log('Scoped discovery fixtures removed.');
  }
  await disconnectDatabase();
}
