import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostSchema, updatePostSchema, commentSchema, feedSchema } from '../src/validators/posts.js';

const post = { spotId: '1234567890abcdef12345678', type: 'experience', caption: 'An honest experience at this place.' };
test('post edits preserve omitted values and cannot move authorship, place or type', () => {
  assert.deepEqual(updatePostSchema.parse({ caption: post.caption }), { caption: post.caption });
  for (const value of [{}, { author: post.spotId }, { type: 'spot' }, { spotId: post.spotId }, { visitStatus: 'verified' }]) assert.equal(updatePostSchema.safeParse(value).success, false);
});
test('post validation bounds tags, photos, visit dates and captions', () => {
  for (const changes of [{ caption: 'short' }, { tags: ['bad tag'] }, { rating: 6 }, { rating: 0 }, { rating: 2.5 }, { visitDate: '2026-02-30' }, { visitDate: '2999-01-01' }, { mediaIds: ['https://example.com'] }]) assert.equal(createPostSchema.safeParse({ ...post, ...changes }).success, false);
  assert.equal(createPostSchema.parse({ ...post, rating: 4 }).rating, 4);
  assert.equal(updatePostSchema.parse({ rating: null }).rating, null);
  assert.equal(createPostSchema.safeParse({ ...post, visitDate: '2025-12-01T12:00:00.000Z' }).success, true);
});
test('comments and feeds reject empty content and injected query operators', () => {
  assert.equal(commentSchema.safeParse({ content: '   ' }).success, false);
  assert.equal(commentSchema.safeParse({ content: 'A reply', parentCommentId: 'not-an-id' }).success, false);
  assert.equal(feedSchema.safeParse({ authorId: { $ne: null } }).success, false);
  assert.equal(feedSchema.safeParse({ saved: 'yes' }).success, false);
  assert.equal(feedSchema.parse({ saved: 'false' }).saved, false);
});
