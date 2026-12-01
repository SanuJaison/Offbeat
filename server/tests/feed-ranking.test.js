import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPost } from '../src/services/feed-ranking.js';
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
