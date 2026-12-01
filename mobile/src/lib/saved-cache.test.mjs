import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('./saved-cache-core.js', import.meta.url), 'utf8');
const { createSavedCache, savedSnapshot, MAX_SAVED_POSTS } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const owner = '1234567890abcdef12345678', other = '1234567890abcdef12345679';
const post = { id: '1234567890abcdef12345670', caption: 'Public story', spot: { id: owner, name: 'A place', address: 'An address', coordinates: { latitude: 10 } }, author: { id: owner, username: 'author', email: 'private@example.com' }, media: [{ url: 'https://res.cloudinary.com/test/image.jpg' }], visitId: other, tokens: 'secret' };
function fixture() { let raw = null; const cache = createSavedCache({ read: async () => raw, write: async (value) => { raw = value; }, remove: async () => { raw = null; } }); return { cache, raw: () => raw }; }
test('offline snapshots allow only bounded public reading fields', () => {
  const snapshot = savedSnapshot(post, 'today');
  assert.equal(snapshot.tokens, undefined); assert.equal(snapshot.visitId, undefined); assert.equal(snapshot.author.email, undefined); assert.equal(snapshot.spot.coordinates, undefined);
  assert.equal(savedSnapshot({ ...post, media: [{ url: 'javascript:bad' }] }, 'today').media.length, 0);
});
test('logout wins over late sync and switching accounts isolates saved content', async () => {
  const { cache, raw } = fixture(); await cache.activate(owner); const ticket = cache.ticket(owner);
  await cache.clear(); assert.equal(await cache.replace(owner, [post], ticket), false); assert.equal(raw(), null);
  await cache.activate(owner); await cache.update(owner, post, true); assert.equal((await cache.getSnapshot(other)).posts.length, 0);
  await cache.activate(other); assert.equal((await cache.getSnapshot(owner)).posts.length, 0);
});
test('unsaving during a network sync cannot restore the removed bookmark', async () => {
  const { cache } = fixture(); await cache.activate(owner); await cache.update(owner, post, true); const ticket = cache.ticket(owner);
  await cache.update(owner, post, false); assert.equal(await cache.replace(owner, [post], ticket), false); assert.equal((await cache.getSnapshot(owner)).posts.length, 0);
});
test('full refresh prunes removed posts and the cache never grows past its cap', async () => {
  const { cache } = fixture(); await cache.activate(owner); const posts = Array.from({ length: 130 }, (_, index) => ({ ...post, id: index.toString(16).padStart(24, '0') }));
  await cache.replace(owner, posts, cache.ticket(owner)); assert.equal((await cache.getSnapshot(owner)).posts.length, MAX_SAVED_POSTS);
  await cache.replace(owner, [], cache.ticket(owner)); assert.equal((await cache.getSnapshot(owner)).posts.length, 0);
});
