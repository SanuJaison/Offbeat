import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { Platform } from 'react-native';
import { api } from './api';
import { createSavedCache, MAX_SAVED_POSTS } from './saved-cache-core';

const KEY = 'offbeat.saved.v1';
const cache = createSavedCache({ read: () => AsyncStorage.getItem(KEY), write: (value) => AsyncStorage.setItem(KEY, value), remove: () => AsyncStorage.removeItem(KEY) });
const pending = new Map();
export const getSavedSnapshot = cache.getSnapshot;
export const subscribeSaved = cache.subscribe;
export const activateSaved = cache.activate;
export const clearSaved = () => { pending.clear(); return cache.clear(); };

function prefetch(posts) {
  if (Platform.OS === 'web') return; // Browser caching remains browser-managed.
  const urls = posts.map((post) => (post.media?.[0] || post.spot?.photos?.[0])?.url).filter(Boolean);
  if (urls.length) Image.prefetch(urls, 'disk').catch(() => {});
}
export async function updateSavedPost(ownerId, post) {
  const updated = await cache.update(ownerId, post, !!post.viewer?.saved);
  if (updated && post.viewer?.saved) prefetch([post]);
}
export function syncSavedPosts(ownerId) {
  if (pending.has(ownerId)) return pending.get(ownerId);
  const ticket = cache.ticket(ownerId);
  if (!ticket) return Promise.resolve();
  const operation = (async () => {
    const posts = []; let cursor;
    do {
      const query = new URLSearchParams({ saved: 'true', limit: '50' }); if (cursor) query.set('cursor', cursor);
      const data = await api(`/posts/feed?${query}`);
      posts.push(...data.posts); cursor = data.nextCursor;
    } while (cursor && posts.length < MAX_SAVED_POSTS);
    const replaced = await cache.replace(ownerId, posts, ticket);
    if (replaced) prefetch(posts.slice(0, MAX_SAVED_POSTS));
  })();
  pending.set(ownerId, operation);
  operation.finally(() => { if (pending.get(ownerId) === operation) pending.delete(ownerId); }).catch(() => {});
  return operation;
}
