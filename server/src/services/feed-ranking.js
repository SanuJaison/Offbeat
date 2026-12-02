import { distanceMeters } from '../utils/geo.js';
import { createHash } from 'node:crypto';

// Refresh changes close contenders without overwhelming affinity or usefulness.
// A snapshot stores the resulting order, so pagination never reshuffles.
export function refreshVariation(postId, seed) {
  return seed ? createHash('sha256').update(`${seed}:${postId}`).digest().readUInt32BE(0) / 0xffffffff * 4 : 0;
}

export function relatedScore(post, anchor) {
  if (!anchor) return 0;
  const placeId = (value) => String(value?.id || value?._id || value || '');
  if (placeId(post.spot) === placeId(anchor.spot)) return 30;
  const category = post.spot?.category === anchor.spot?.category ? 8 : 0;
  const shared = (post.moods || []).filter((mood) => anchor.moods?.includes(mood)).length;
  const tags = (post.tags || []).filter((tag) => anchor.tags?.includes(tag)).length;
  return category + Math.min(4, shared + tags);
}

export const interestsToCategories = { coffee: 'food-drinks', food: 'food-drinks', nature: 'nature', beaches: 'relaxation', art: 'activities', books: 'work-study', adventure: 'adventure', work: 'work-study', music: 'hangouts', markets: 'shopping', heritage: 'activities' };

// A transparent, bounded starting model. Likes contribute a small, capped
// signal; usefulness, recent visits and recency keep old viral posts in check.
export function rankPost(post, { now = Date.now(), source = 'for-you', followed = new Set(), preferred = new Set(), savedCategories = new Set(), mood, location, recentVisitors = 0 } = {}) {
  const ageHours = Math.max(0, (now - new Date(post.createdAt).getTime()) / 3600000);
  const counts = post.counts || {};
  const signal = (name, cap) => Math.log1p(Math.max(0, Math.min(cap, counts[name] || 0)));
  const engagement = signal('helpful', 50) * 5 + signal('saves', 50) * 3 + signal('comments', 40) * 1.5 + signal('likes', 20) * 0.3;
  const visits = Math.min(8, Math.sqrt(Math.max(0, recentVisitors)) * 1.5);
  const quality = Math.min(2, post.media?.length || 0) * 0.75 + (post.type === 'experience' ? 1 : 0);
  let score = (engagement + visits + quality) / Math.pow(1 + ageHours / 24, 0.7) + 4 * Math.exp(-ageHours / 72);
  if (source === 'for-you') {
    score += followed.has(String(post.author)) ? 6 : 0;
    score += preferred.has(post.spot?.category) ? 5 : 0;
    score += savedCategories.has(post.spot?.category) ? 3 : 0;
    score += mood && (post.moods?.includes(mood) || post.spot?.moods?.includes(mood)) ? 3 : 0;
  }
  if (location && post.spot?.location?.coordinates) {
    const km = distanceMeters(location, post.spot.location.coordinates) / 1000;
    score += Math.max(0, 4 - km / 5);
  }
  return score;
}
