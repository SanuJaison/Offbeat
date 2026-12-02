// Explicit isolated regression; no production writes or external media operations.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Spot } from '../src/models/Spot.js';
import { Post, FeedSnapshot } from '../src/models/Post.js';
import { Follow, Interaction, UserBlock } from '../src/models/Social.js';
import { feed } from '../src/services/posts.js';
import { feedSchema } from '../src/validators/posts.js';

if (env.production || env.databaseName !== 'offbeat_test') throw new Error('This regression requires NODE_ENV=test and MONGODB_DB_NAME=offbeat_test.');
const suffix = randomBytes(6).toString('hex');
const userIds = Array.from({ length: 3 }, () => new mongoose.Types.ObjectId());
const spotId = new mongoose.Types.ObjectId();
const oldId = new mongoose.Types.ObjectId(`50000000${randomBytes(8).toString('hex')}`);
const newerIds = Array.from({ length: 501 }, () => new mongoose.Types.ObjectId());
const postIds = [oldId, ...newerIds];
let checks = 0;
const check = (name, value) => { assert.ok(value, name); checks++; console.log(`PASS ${name}`); };
try {
  await connectDatabase();
  await Promise.all([User, Spot, Post, FeedSnapshot, Follow, Interaction, UserBlock].map((Model) => Model.init()));
  const users = await User.create(userIds.map((_id, index) => ({ _id, username: `boundary${index}_${suffix}`, email: `boundary${index}_${suffix}@example.invalid`, displayName: 'Scoped boundary fixture', passwordHash: 'unusable-fixture-secret' })));
  const [viewer, followed, original] = users;
  const photo = { asset: new mongoose.Types.ObjectId(), url: 'https://example.invalid/fixture.jpg' };
  await Spot.create({ _id: spotId, name: `Boundary ${suffix}`, normalizedName: `boundary ${suffix}`, description: 'Scoped regression fixture.', address: 'Fixture only', category: 'nature', location: { type: 'Point', coordinates: [76, 10] }, photos: [photo], createdBy: followed._id });
  await Follow.create({ follower: viewer._id, following: followed._id });
  const now = Date.now();
  await Post.insertMany(postIds.map((_id, index) => ({ _id, author: index ? followed._id : original._id, spot: spotId, type: 'recommendation', caption: `Boundary ${suffix} story ${index}`, media: [photo], createdAt: new Date(now - (index ? 3600000 + index * 1000 : 365 * 86400000)) })));
  await Interaction.create([
    { user: followed._id, targetType: 'post', targetId: oldId, type: 'repost', createdAt: new Date(now - 60000) },
    { user: followed._id, targetType: 'post', targetId: newerIds[0], type: 'repost', createdAt: new Date(now - 1800000) },
  ]);
  const query = { source: 'following', q: suffix, seed: 'boundary-refresh', limit: '50' };
  const page = (extra = {}) => feed(feedSchema.parse({ ...query, ...extra }), viewer);
  const first = await page();
  check('fresh repost of an old unfollowed author leads 501 newer authored posts', first.posts[0]?.id === String(oldId) && first.posts[0].repostedBy?.id === String(followed._id));
  const cursor = JSON.parse(Buffer.from(first.nextCursor, 'base64url').toString());
  const snapshot = await FeedSnapshot.findById(cursor.id).lean();
  check('ranked snapshot remains capped at 500 unique canonical posts', snapshot.ids.length === 500 && new Set(snapshot.ids.map(String)).size === 500);
  check('authored post that was also reposted appears only once', snapshot.ids.filter((id) => String(id) === String(newerIds[0])).length === 1);
  const startCursor = Buffer.from(JSON.stringify({ ...cursor, offset: 0 })).toString('base64url');
  const repeat = await page({ cursor: startCursor });
  check('the selected snapshot remains stable', JSON.stringify(repeat.posts.map((post) => post.id)) === JSON.stringify(first.posts.map((post) => post.id)));
  const seen = first.posts.map((post) => post.id);
  let next = first.nextCursor;
  while (next) { const result = await page({ cursor: next }); seen.push(...result.posts.map((post) => post.id)); next = result.nextCursor; }
  check('pagination traverses exactly 500 posts without repeats', seen.length === 500 && new Set(seen).size === 500);

  await Interaction.create({ user: viewer._id, targetType: 'post', targetId: oldId, type: 'hide' });
  check('an old repost still obeys hide on fresh queries and existing snapshot pages', !(await page()).posts.some((post) => post.id === String(oldId)) && !(await page({ cursor: startCursor })).posts.some((post) => post.id === String(oldId)));
  await Interaction.deleteOne({ user: viewer._id, targetId: oldId, type: 'hide' });
  await UserBlock.create({ blocker: viewer._id, blocked: original._id });
  check('blocking the original author removes the injected repost', !(await page({ cursor: startCursor })).posts.some((post) => post.id === String(oldId)));
  await UserBlock.deleteOne({ blocker: viewer._id, blocked: original._id });
  await Interaction.deleteOne({ user: followed._id, targetId: oldId, type: 'repost' });
  check('unreposting removes eligibility from an existing snapshot', !(await page({ cursor: startCursor })).posts.some((post) => post.id === String(oldId)));
  await Follow.deleteOne({ follower: viewer._id, following: followed._id });
  check('unfollowing removes authored posts and reposts from the snapshot', (await page({ cursor: startCursor })).posts.length === 0);

  // Seeded IDs are hashes, so a newer post may have a lower ObjectId than all
  // older posts. Actual creation time must determine entry into the pool.
  const lowId = new mongoose.Types.ObjectId(`40000000${randomBytes(8).toString('hex')}`);
  postIds.push(lowId);
  await Post.create({ _id: lowId, author: original._id, spot: spotId, type: 'recommendation', caption: `Boundary ${suffix} newest low-ID story`, media: [photo], createdAt: new Date(now - 1000) });
  const recent = await feed(feedSchema.parse({ source: 'for-you', q: suffix, seed: 'hashed-id-boundary', limit: '50' }), viewer);
  const recentCursor = JSON.parse(Buffer.from(recent.nextCursor, 'base64url').toString());
  const recentSnapshot = await FeedSnapshot.findById(recentCursor.id).lean();
  check('newest low-ID post enters discovery ahead of 501 older high-ID posts', recentSnapshot.ids.some((id) => String(id) === String(lowId)) && recentSnapshot.ids.length === 500);
  console.log(`Completed ${checks} following boundary checks.`);
} finally {
  if (mongoose.connection.readyState === 1) {
    await FeedSnapshot.deleteMany({ viewer: userIds[0] });
    await Interaction.deleteMany({ user: { $in: userIds } });
    await Follow.deleteMany({ follower: userIds[0] });
    await UserBlock.deleteMany({ blocker: userIds[0] });
    await Post.deleteMany({ _id: { $in: postIds } });
    await Spot.deleteOne({ _id: spotId });
    await User.deleteMany({ _id: { $in: userIds } });
    console.log('Scoped following boundary fixtures removed.');
  }
  await disconnectDatabase();
}
