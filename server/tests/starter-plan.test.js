import test from 'node:test';
import assert from 'node:assert/strict';
import { batch, makeStarterPlan, recordId } from '../scripts/starter/plan.mjs';
import { reputationPolicy, pointsFor } from '../src/config/reputation.js';
import { summarizeReputation } from '../src/services/reputation.js';
import { User } from '../src/models/User.js';
import { Spot } from '../src/models/Spot.js';
import { Post } from '../src/models/Post.js';
import { Follow, Interaction } from '../src/models/Social.js';
import { Comment } from '../src/models/Comment.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';

// Pure generated fixtures: no database connection, uploads, or production manifests.
const now = new Date('2026-12-02T12:00:00.000Z');
const places = Array.from({ length: 77 }, (_, index) => ({
  title: `Fixture place ${index}`, region: 'Fixture region', country: index < 58 ? 'India' : 'Japan',
  category: ['nature', 'food-drinks', 'activities', 'adventure'][index % 4],
  coordinates: { latitude: 10 + index / 100, longitude: 76 + index / 100 },
  imageUrl: `https://upload.wikimedia.org/fixture-${index}.jpg`,
  credit: { author: 'Fixture author', title: `Fixture ${index}`, sourceUrl: `https://commons.wikimedia.org/wiki/File:Fixture-${index}.jpg`, license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
}));
const portraits = Array.from({ length: 150 }, (_, index) => ({
  id: `fixture-${index}`, path: `fixture-${index}.jpg`, sha256: String(index).padStart(64, '0'),
  synthetic: true, license: 'MIT', genderFromPrompt: index % 2 ? 'man' : 'woman',
}));
const plan = makeStarterPlan(places, portraits, now);
const users = new Map(plan.users.map((user) => [user._id, user]));
const spots = new Map(plan.spots.map((spot) => [spot._id, spot]));
const posts = new Map(plan.posts.map((post) => [post._id, post]));
const comments = new Map(plan.comments.map((comment) => [comment._id, comment]));
const countBy = (records, key) => records.reduce((result, record) => {
  const value = key(record); result.set(value, (result.get(value) || 0) + 1); return result;
}, new Map());

test('starter plan is deterministic and reserves distinct valid IDs across all record kinds', () => {
  assert.deepEqual(makeStarterPlan(places, portraits, now), plan);
  const later = makeStarterPlan(places, portraits, new Date(now.getTime() + 86400000));
  const ids = [];
  for (const table of ['users', 'spots', 'posts', 'follows', 'interactions', 'comments', 'events']) {
    assert.deepEqual(later[table].map((row) => row._id), plan[table].map((row) => row._id));
    for (const row of plan[table]) {
      assert.match(row._id, /^[a-f0-9]{24}$/);
      assert.ok(Date.parse(row.createdAt) <= now.getTime(), `${table}: no future history`);
      ids.push(row._id);
    }
  }
  assert.equal(new Set(ids).size, ids.length);
  assert.notEqual(recordId('user', '1'), recordId('post', '1'));
  assert.throws(() => makeStarterPlan(places.slice(0, 59), portraits, now));
  assert.throws(() => makeStarterPlan(places, portraits.slice(0, 149), now));
});

test('150 fictional accounts are mostly Indian, use unique identities, and are disabled for sign-in', async () => {
  assert.equal(plan.users.length, 150);
  assert.equal(plan.users.filter((user) => user.country === 'India').length, 108);
  assert.equal(new Set(plan.users.map((user) => user.username)).size, 150);
  assert.equal(new Set(plan.users.map((user) => user.email)).size, 150);
  assert.equal(new Set(plan.users.map((user) => user.portrait.id)).size, 150);
  for (const user of plan.users) {
    assert.equal(user.seedBatch, batch);
    assert.match(user.email, /@profiles\.offbeat\.invalid$/);
    assert.equal(user.passwordHash, undefined);
    assert.equal(user.portrait.synthetic, true);
    assert.doesNotMatch(`${user.username} ${user.displayName} ${user.bio}`, /demo|test|placeholder/i);
    assert.ok(plan.posts.some((post) => post.author === user._id));
    await new User({ ...user, passwordHash: 'unusable-fixture-secret' }).validate();
  }
});

test('all posts, replies, follows and interactions refer only to existing starter records', async () => {
  for (const spot of plan.spots) {
    assert.ok(users.has(spot.createdBy));
    const intros = plan.posts.filter((post) => post.spot === spot._id && post.type === 'spot');
    assert.equal(intros.length, 1);
    assert.equal(intros[0].author, spot.createdBy);
  }
  for (const post of plan.posts) {
    assert.ok(users.has(post.author)); assert.ok(spots.has(post.spot));
    assert.ok(Date.parse(post.createdAt) >= Date.parse(users.get(post.author).createdAt));
    assert.equal(post.visitStatus, 'unverified'); assert.equal(post.visitDate, null);
    assert.equal(post.visit, undefined);
    if (post.originalPost) {
      const original = posts.get(post.originalPost);
      assert.ok(original); assert.equal(original.spot, post.spot); assert.equal(original.type, 'spot');
      assert.ok(Date.parse(original.createdAt) <= Date.parse(post.createdAt));
    }
  }
  const followKeys = new Set();
  for (const follow of plan.follows) {
    assert.ok(users.has(follow.follower)); assert.ok(users.has(follow.following));
    assert.notEqual(follow.follower, follow.following);
    const key = `${follow.follower}:${follow.following}`;
    assert.ok(!followKeys.has(key)); followKeys.add(key);
    await new Follow(follow).validate();
  }
  const reactionKeys = new Set();
  for (const reaction of plan.interactions) {
    assert.ok(users.has(reaction.user));
    const target = (reaction.targetType === 'post' ? posts : comments).get(reaction.targetId);
    assert.ok(target); assert.ok(Date.parse(reaction.createdAt) >= Date.parse(target.createdAt));
    if (reaction.type === 'helpful') assert.notEqual(reaction.user, target.author);
    if (reaction.type === 'repost') assert.equal(reaction.targetType, 'post');
    const key = `${reaction.user}:${reaction.targetType}:${reaction.targetId}:${reaction.type}`;
    assert.ok(!reactionKeys.has(key)); reactionKeys.add(key);
    await new Interaction(reaction).validate();
  }
  for (const comment of plan.comments) {
    assert.ok(users.has(comment.author)); assert.ok(posts.has(comment.post));
    assert.ok(Date.parse(comment.createdAt) >= Date.parse(posts.get(comment.post).createdAt));
    if (comment.parentComment) {
      const parent = comments.get(comment.parentComment);
      assert.ok(parent); assert.equal(parent.post, comment.post); assert.equal(comment.depth, parent.depth + 1);
      assert.ok(Date.parse(comment.createdAt) >= Date.parse(parent.createdAt));
    } else assert.equal(comment.depth, 0);
    await new Comment(comment).validate();
  }
});

test('all denormalized counts exactly equal authored records and unique social actions', () => {
  const authored = countBy(plan.posts, (post) => post.author);
  const experienced = countBy(plan.posts.filter((post) => post.type === 'experience'), (post) => post.author);
  const saved = countBy(plan.interactions.filter((reaction) => reaction.type === 'save'), (reaction) => reaction.user);
  const following = countBy(plan.follows, (follow) => follow.follower);
  const followers = countBy(plan.follows, (follow) => follow.following);
  for (const user of plan.users) {
    assert.deepEqual(user.counts, { posts: authored.get(user._id) || 0, experiences: experienced.get(user._id) || 0, saved: saved.get(user._id) || 0 });
    assert.equal(user.followerCount, followers.get(user._id) || 0);
    assert.equal(user.followingCount, following.get(user._id) || 0);
  }
  const reactions = countBy(plan.interactions, (reaction) => `${reaction.targetId}:${reaction.type}`);
  const commentTotals = countBy(plan.comments.filter((comment) => !comment.isDeleted), (comment) => comment.post);
  for (const post of plan.posts) {
    for (const [field, action] of [['likes', 'like'], ['helpful', 'helpful'], ['saves', 'save'], ['reposts', 'repost']]) {
      assert.equal(post.counts[field], reactions.get(`${post._id}:${action}`) || 0);
    }
    assert.equal(post.counts.comments, commentTotals.get(post._id) || 0);
  }
  for (const comment of plan.comments) assert.equal(comment.likeCount, reactions.get(`${comment._id}:like`) || 0);
  const spotPosts = countBy(plan.posts, (post) => post.spot);
  for (const spot of plan.spots) assert.equal(spot.communityPostCount, spotPosts.get(spot._id) || 0);
});

test('reputation derives from eligible contributions and helpful votes within UTC daily limits', async () => {
  const keys = new Set();
  const published = new Map(); const received = new Map(); const actorDays = new Map();
  const helpful = new Set(plan.interactions.filter((reaction) => reaction.type === 'helpful').map((reaction) => `${reaction.targetId}:${reaction.user}`));
  for (const event of plan.events) {
    assert.ok(!keys.has(event.key)); keys.add(event.key);
    const post = posts.get(event.post);
    assert.ok(post); assert.equal(event.user, post.author); assert.equal(event.spot, post.spot);
    assert.equal(event.category, spots.get(post.spot).category);
    assert.equal(event.points, pointsFor(event.kind)); assert.equal(event.active, true);
    assert.notEqual(event.kind, 'confirmed_visit'); assert.equal(event.visit, undefined);
    const dayKey = `${event.user}:${event.createdAt.slice(0, 10)}`;
    if (['spot', 'experience'].includes(event.kind)) {
      assert.equal(event.kind, post.type); assert.equal(event.key, `post:${post._id}`);
      published.set(dayKey, (published.get(dayKey) || 0) + 1);
    } else if (event.kind === 'photo') {
      assert.equal(event.key, `photo:${post._id}:0`);
      assert.ok(plan.events.some((candidate) => candidate.key === `post:${post._id}`));
    } else {
      assert.equal(event.kind, 'helpful'); assert.notEqual(event.actor, event.user);
      assert.ok(helpful.has(`${event.post}:${event.actor}`));
      assert.equal(event.key, `helpful:${event.post}:${event.actor}`);
      received.set(dayKey, (received.get(dayKey) || 0) + 1);
      const actorKey = `${dayKey}:${event.actor}`;
      actorDays.set(actorKey, (actorDays.get(actorKey) || 0) + 1);
    }
    await new ReputationEvent(event).validate();
  }
  for (const value of published.values()) assert.ok(value <= reputationPolicy.limits.contributionPostsPerDay);
  for (const value of received.values()) assert.ok(value <= reputationPolicy.limits.helpfulVotesReceivedPerDay);
  for (const value of actorDays.values()) assert.ok(value <= reputationPolicy.limits.helpfulVotesPerVoterAuthorPerDay);
  for (const user of plan.users) {
    const summary = summarizeReputation(plan.events.filter((event) => event.user === user._id));
    assert.equal(user.reputationScore, summary.score); assert.equal(user.rank, summary.rank); assert.deepEqual(user.badges, summary.badges);
  }
});

test('one separate owned media asset per post can satisfy the canonical spot and post schemas', async () => {
  const assetIds = new Set();
  for (const post of plan.posts) {
    const asset = recordId('asset', post._id); assert.ok(!assetIds.has(asset)); assetIds.add(asset);
    const media = [{ asset, url: 'https://res.cloudinary.com/fixture/image/upload/photo.webp', width: 1200, height: 800, credit: spots.get(post.spot).credit }];
    await new Post({ ...post, media }).validate();
    if (post.type === 'spot') await new Spot({ ...spots.get(post.spot), photos: media }).validate();
  }
});
