import { Platform, Share } from 'react-native';
import * as Linking from 'expo-linking';
import { api, ApiError } from './api';
export { shortCalendarDate } from './calendar-date';

export const postTypeLabel = (type) => ({ spot: 'A new discovery', experience: 'An experience', recommendation: 'Worth a visit', visit: 'A little visit update' }[type] || 'A shared discovery');
export function getPosts(filters = {}, options = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') query.set(key, String(value)); });
  return api(`/posts/feed?${query}`, options);
}
export const getPost = (id, options = {}) => api(`/posts/${encodeURIComponent(id)}`, options);
export const toggleReaction = (post, kind) => api(`/posts/${post.id}/${kind}`, { method: post.viewer?.[{ like: 'liked', helpful: 'helpful', save: 'saved', repost: 'reposted' }[kind]] ? 'DELETE' : 'POST' });
export async function sharePost(post) {
  const url = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/post/${post.id}` : Linking.createURL(`/post/${post.id}`);
  const message = `${post.spot?.name || 'A discovery on Offbeat'} — shared by @${post.author?.username || 'an explorer'}\n${url}`;
  try {
    const title = post.spot?.name || 'Offbeat discovery';
    if (Platform.OS === 'web') {
      if (globalThis.navigator?.share) { await globalThis.navigator.share({ title, text: message }); return 'shared'; }
      if (!globalThis.navigator?.clipboard?.writeText) throw new ApiError('Sharing is unavailable in this browser. Try opening Offbeat in a secure browser window.');
      await globalThis.navigator.clipboard.writeText(message); return 'copied';
    }
    const result = await Share.share({ title, message });
    return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch (error) { if (error?.name === 'AbortError') return 'cancelled'; throw error; }
}
export function shortDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }) : '';
}
