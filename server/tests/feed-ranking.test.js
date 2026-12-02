import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPost, refreshVariation, relatedScore } from '../src/services/feed-ranking.js';
import { feedSchema } from '../src/validators/posts.js';

const now = Date.parse('2026-12-01T12:00:00Z');
const post = { author: 'author', type: 'experience', createdAt: new Date(now), media: [{}], spot: { category: 'nature', location: { coordinates: [76, 10] } }, counts: {} };
test('helpful feedback outweighs arbitrarily many likes at equal age', () => {
  assert.ok(rankPost({ ...post, counts: { helpful: 3 } }, { now }) > rankPost({ ...post, counts: { likes: 1000000 } }, { now }));
  assert.equal(rankPost({ ...post, counts: { likes: 20 } }, { now }), rankPost({ ...post, counts: { likes: 999 } }, { now }));
});
test('affinity changes recommendations while trending stays independent of follows', () => {
  const affinity = { now, followed: new Set(['author']), preferred: new Set(['nature']), savedCategories: new Set(['nature']) };
  assert.ok(rankPost(post, affinity) > rankPost(post, { now }));
  assert.equal(rankPost(post, { ...affinity, source: 'trending' }), rankPost(post, { now, source: 'trending' }));
});
test('recency, selected distance and distinct recent visitors influence ranking', () => {
  assert.ok(rankPost(post, { now }) > rankPost({ ...post, createdAt: new Date(now - 90 * 86400000) }, { now }));
  assert.ok(rankPost(post, { now, location: [76, 10] }) > rankPost(post, { now, location: [70, 10] }));
  assert.ok(rankPost(post, { now, recentVisitors: 3 }) > rankPost(post, { now }));
});
test('feed filters reject incomplete location and accept bounded explicit discovery', () => {
  for (const value of [{ lat: '10' }, { radiusKm: '20' }, { lat: '10', lng: '200' }, { q: { $ne: '' } }, { mood: 'unknown' }]) assert.equal(feedSchema.safeParse(value).success, false);
  assert.equal(feedSchema.parse({ lat: '10', lng: '76', radiusKm: '20', mood: 'peaceful', q: 'café' }).lat, 10);
});

test('refresh variety is deterministic per seed and cannot overwhelm major relevance signals', () => {
  const ids = Array.from({ length: 30 }, (_, index) => `post-${index}`);
  const order = (seed) => [...ids].sort((a, b) => refreshVariation(b, seed) - refreshVariation(a, seed));
  assert.deepEqual(order('refresh-one'), order('refresh-one'));
  assert.notDeepEqual(order('refresh-one'), order('refresh-two'));
  for (const id of ids) assert.ok(refreshVariation(id, 'seed') >= 0 && refreshVariation(id, 'seed') <= 4);
  assert.equal(refreshVariation('post', ''), 0);
  assert.ok(rankPost(post, { now, preferred: new Set(['nature']) }) > rankPost(post, { now }) + 4);
});

test('related stories prioritize the selected place then its category and shared interests', () => {
  const anchor = { spot: { id: 'place-a', category: 'nature' }, moods: ['peaceful'], tags: ['walk'] };
  const samePlace = relatedScore({ spot: { _id: 'place-a', category: 'nature' } }, anchor);
  const sameCategory = relatedScore({ spot: { _id: 'place-b', category: 'nature' }, moods: ['peaceful'] }, anchor);
  assert.ok(samePlace > sameCategory + 4);
  assert.ok(sameCategory > relatedScore({ spot: { _id: 'place-c', category: 'shopping' } }, anchor) + 4);
});

test('feed seeds, repost profile filters and complete map bounds are validated', () => {
  assert.equal(feedSchema.parse({ seed: 'refresh_123', relatedTo: '1234567890abcdef12345678' }).seed, 'refresh_123');
  for (const value of [{ seed: 'x'.repeat(65) }, { seed: { $ne: '' } }, { seed: 'a b' }, { west: '10' }, { west: '10', east: '20', south: '30', north: '20' }, { authorId: '1234567890abcdef12345678', repostedBy: '1234567890abcdef12345678' }]) assert.equal(feedSchema.safeParse(value).success, false);
  assert.deepEqual(feedSchema.parse({ moods: 'peaceful,peaceful', west: '170', east: '-170', south: '-20', north: '20' }).moods, ['peaceful']);
});
