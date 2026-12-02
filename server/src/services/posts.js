import { mediaCredit } from '../models/MediaCredit.js';
import mongoose from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Post, FeedSnapshot } from '../models/Post.js';
import { Spot } from '../models/Spot.js';
import { User } from '../models/User.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { Interaction, Follow } from '../models/Social.js';
import { Comment } from '../models/Comment.js';
import { Visit } from '../models/Visit.js';
import { ApiError } from '../middleware/errors.js';
import { blockedUserIds, assertVisibleAuthor, lockSocialPair } from './social.js';
import { awardPublishedPost, syncPhotoAwards, awardHelpful, reversePostAwards } from './reputation.js';
import { attachVisitToNewPost } from './visits.js';
import { transaction } from './transaction.js';
import { queueNotification, queueMentions } from './notifications.js';
import { interestsToCategories, rankPost, refreshVariation, relatedScore } from './feed-ranking.js';
import { mapPlaceFilter } from './discovery-filter.js';

const publicFields = 'username displayName avatar rank reputationScore';
const populate = [
  { path: 'author', select: publicFields, match: { accountStatus: { $ne: 'deleting' } } }, { path: 'spot' },
  { path: 'originalPost', match: { status: 'active' }, select: 'author', populate: { path: 'author', select: publicFields } },
];
export function publicAuthor(user) {
  return user?.username ? { id: String(user._id), username: user.username, displayName: user.displayName,
    avatar: { url: user.avatar?.url || null, publicId: user.avatar?.publicId || null }, rank: user.rank, reputationScore: user.reputationScore } : null;
}

function serializePost(post, reactions = [], blocked = [], viewer) {
  const spot = post.spot;
  const originalAuthor = post.originalPost?.author;
  return {
    id: String(post._id), author: publicAuthor(post.author),
    spot: { id: String(spot._id), name: spot.name, address: spot.address, category: spot.category,
      coordinates: { latitude: spot.location.coordinates[1], longitude: spot.location.coordinates[0] },
      photos: spot.photos.map((photo) => ({ id: String(photo.asset), url: photo.url, width: photo.width, height: photo.height, ...mediaCredit(photo) })), priceRange: spot.priceRange, setting: spot.setting },
    type: post.type, caption: post.caption, rating: post.rating || null,
    media: post.media.map((photo) => ({ id: String(photo.asset), url: photo.url, width: photo.width, height: photo.height, ...mediaCredit(photo) })),
    moods: post.moods, tags: post.tags, visitDate: post.visitDate, visitStatus: post.visitStatus,
    visitId: viewer && String(post.author?._id) === String(viewer) && post.visit ? String(post.visit) : null,
    originalPostId: post.originalPost?._id ? String(post.originalPost._id) : null,
    originalPost: originalAuthor && !blocked.includes(String(originalAuthor._id)) ? { id: String(post.originalPost._id), author: publicAuthor(originalAuthor) } : null,
    counts: { likes: post.counts.likes, helpful: post.counts.helpful, comments: post.counts.comments, saves: post.counts.saves, reposts: post.counts.reposts || 0 },
    viewer: { liked: reactions.includes('like'), helpful: reactions.includes('helpful'), saved: reactions.includes('save'), reposted: reactions.includes('repost') },
    createdAt: post.createdAt, updatedAt: post.updatedAt,
  };
}

async function serializeMany(posts, viewer) {
  const blocked = (await blockedUserIds(viewer)).map(String);
  const interactions = viewer ? await Interaction.find({ user: viewer, targetType: 'post', targetId: { $in: posts.map((post) => post._id) } }).select('targetId type') : [];
  const map = new Map();
  for (const item of interactions) map.set(String(item.targetId), [...(map.get(String(item.targetId)) || []), item.type]);
  return posts.filter((post) => post.spot?.status === 'active' && post.author && !blocked.includes(String(post.author._id)))
    .map((post) => serializePost(post, map.get(String(post._id)) || [], blocked, viewer));
}

export async function getPost(id, viewer) {
  const post = await Post.findOne({ _id: id, status: 'active' }).populate(populate);
  if (!post || !post.author || post.spot?.status !== 'active') throw new ApiError(404, 'This post is no longer available.', 'not_found');
  await assertVisibleAuthor(post.author._id, viewer);
  const result = (await serializeMany([post], viewer))[0];
  const blocked = await blockedUserIds(viewer);
  const hidden = viewer ? await Interaction.find({ user: viewer, targetType: 'post', type: 'hide' }).select('targetId') : [];
  result.counts.linkedExperiences = await Post.countDocuments({ originalPost: post._id, type: 'experience', status: 'active', author: { $nin: blocked }, _id: { $nin: hidden.map((item) => item.targetId) } });
  return result;
}

export async function getPostsByIds(ids, viewer) {
  const records = await Post.find({ _id: { $in: ids }, status: 'active' }).populate(populate);
  const indexed = new Map(records.map((record) => [String(record._id), record]));
  return serializeMany(ids.map((id) => indexed.get(String(id))).filter(Boolean), viewer);
}

async function attachPostMedia(ids, userId, postId, spot, type, session) {
  const assets = await MediaAsset.find({ _id: { $in: ids }, owner: userId, state: 'ready',
    $and: [{ $or: [{ attachedPost: null }, { attachedPost: postId }] },
      { $or: [{ attachedSpot: null }, ...(type === 'spot' ? [{ attachedSpot: spot._id }] : [])] }],
  }).session(session);
  if (assets.length !== ids.length) throw new ApiError(400, 'Choose your own available photos.', 'invalid_media', { mediaIds: 'Some photos are already used or belong to another explorer.' });
  await MediaAsset.updateMany({ attachedPost: postId, _id: { $nin: ids } }, { $set: { attachedPost: null } }, { session });
  await MediaAsset.updateMany({ _id: { $in: ids } }, { $set: { attachedPost: postId } }, { session });
  const byId = new Map(assets.map((asset) => [String(asset._id), asset]));
  return ids.map((id) => { const asset = byId.get(id); return { asset: asset._id, url: asset.url, width: asset.width, height: asset.height, ...mediaCredit(asset) }; });
}

export async function createIntroductionForSpot(spot, userId, session) {
  const id = new mongoose.Types.ObjectId();
  const media = await attachPostMedia(spot.photos.map((photo) => String(photo.asset)), userId, id, spot, 'spot', session);
  const [post] = await Post.create([{ _id: id, author: userId, spot: spot._id, type: 'spot', caption: spot.description, moods: spot.moods, media }], { session });
  await Spot.updateOne({ _id: spot._id }, { $inc: { communityPostCount: 1 } }, { session });
  await User.updateOne({ _id: userId }, { $inc: { 'counts.posts': 1 } }, { session });
  await awardPublishedPost(post, spot, session);
  await queueMentions(post.caption, userId, post._id, `post:${post._id}`, session);
  return id;
}

export async function createPost(input, viewer) {
  if (input.rating != null && input.type !== 'experience') throw new ApiError(400, 'Ratings belong to experience posts.', 'invalid_rating');
  const id = new mongoose.Types.ObjectId();
  await transaction(async (session) => {
    const spot = await Spot.findOneAndUpdate({ _id: input.spotId, status: 'active' }, { $inc: { revision: 1 } }, { returnDocument: 'after', session });
    if (!spot) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
    await assertVisibleAuthor(spot.createdBy, viewer, session);
    if (input.type === 'spot') {
      if (String(spot.createdBy) !== String(viewer)) throw new ApiError(403, 'Share an experience with this place instead.', 'forbidden');
      const original = await Post.findOne({ spot: spot._id, type: 'spot', status: 'active' }).session(session);
      if (original) { const error = new ApiError(409, 'This spot already has an introduction.', 'duplicate_post'); error.meta = { existingPostId: String(original._id) }; throw error; }
    }
    if (input.originalPostId) {
      const linked = await Post.findOne({ _id: input.originalPostId, spot: spot._id, status: 'active' }).session(session);
      if (!linked) throw new ApiError(400, 'Choose an original post from this same place.', 'invalid_original_post');
      await assertVisibleAuthor(linked.author, viewer, session);
    }
    const ids = input.mediaIds || (input.type === 'spot' ? spot.photos.map((photo) => String(photo.asset)) : []);
    if ((input.type === 'experience' || input.type === 'spot') && ids.length === 0) throw new ApiError(400, 'Add at least one photo to your story.', 'invalid_media', { mediaIds: 'Add at least one photo.' });
    const media = await attachPostMedia(ids, viewer, id, spot, input.type, session);
    const post = new Post({ _id: id, author: viewer, spot: spot._id, type: input.type, caption: input.caption, media,
      moods: input.moods || [], tags: input.tags || [], rating: input.rating || null, visitDate: input.visitDate || null, originalPost: input.originalPostId || null });
    if (input.visitId) await attachVisitToNewPost(input.visitId, post, session);
    await post.save({ session });
    await Spot.updateOne({ _id: spot._id }, { $inc: { communityPostCount: 1 } }, { session });
    await User.updateOne({ _id: viewer }, { $inc: { 'counts.posts': 1, ...(input.type === 'experience' ? { 'counts.experiences': 1 } : {}) } }, { session });
    await awardPublishedPost(post, spot, session);
    let originalAuthor;
    if (post.type === 'experience' && post.originalPost) {
      const original = await Post.findById(post.originalPost).select('author').session(session); originalAuthor = original?.author;
      if (originalAuthor) await queueNotification({ recipient: originalAuthor, sender: viewer, type: 'experience', key: `experience:${post._id}`, referenceType: 'post', referenceId: post._id }, session);
    }
    await queueMentions(post.caption, viewer, post._id, `post:${post._id}`, session, originalAuthor ? [originalAuthor] : []);
  });
  return getPost(id, viewer);
}

export async function updatePost(id, input, viewer) {
  await transaction(async (session) => {
    const post = await Post.findOneAndUpdate({ _id: id, status: 'active' }, { $inc: { revision: 1 } }, { returnDocument: 'after', session });
    if (!post) throw new ApiError(404, 'Post not found.', 'not_found');
    if (String(post.author) !== String(viewer)) throw new ApiError(403, 'Only the author can edit this post.', 'forbidden');
    if (input.rating != null && post.type !== 'experience') throw new ApiError(400, 'Ratings belong to experience posts.', 'invalid_rating');
    const spot = await Spot.findOne({ _id: post.spot, status: 'active' }).session(session);
    if (!spot) throw new ApiError(404, 'Spot not found.', 'not_found');
    if (input.visitDate !== undefined && post.visit) {
      const visit = await Visit.findById(post.visit).session(session);
      if (!input.visitDate || !visit || new Date(input.visitDate).toISOString().slice(0, 10) !== visit.day) throw new ApiError(400, 'Keep the date matching your linked visit.', 'visit_date_mismatch');
    }
    if (input.mediaIds) {
      if (['experience', 'spot'].includes(post.type) && !input.mediaIds.length) throw new ApiError(400, 'Keep at least one photo.', 'invalid_media');
      post.media = await attachPostMedia(input.mediaIds, viewer, post._id, spot, post.type, session);
    }
    for (const key of ['caption', 'moods', 'tags', 'visitDate', 'rating']) if (input[key] !== undefined) post[key] = input[key];
    await post.save({ session });
    if (input.mediaIds) await syncPhotoAwards(post, spot, session);
    if (input.caption) await queueMentions(post.caption, viewer, post._id, `post:${post._id}`, session);
  });
  return getPost(id, viewer);
}

export async function deletePost(id, viewer) {
  await transaction(async (session) => {
    const post = await Post.findOneAndUpdate({ _id: id, status: 'active' }, { $inc: { revision: 1 } }, { returnDocument: 'after', session });
    if (!post) throw new ApiError(404, 'Post not found.', 'not_found');
    if (String(post.author) !== String(viewer)) throw new ApiError(403, 'Only the author can remove this post.', 'forbidden');
    post.status = 'deleted'; await post.save({ session });
    await Spot.updateOne({ _id: post.spot }, { $inc: { communityPostCount: -1 } }, { session });
    await User.updateOne({ _id: viewer }, { $inc: { 'counts.posts': -1, ...(post.type === 'experience' ? { 'counts.experiences': -1 } : {}) } }, { session });
    const saves = await Interaction.find({ targetType: 'post', targetId: post._id, type: 'save' }).select('user').session(session);
    if (saves.length) await User.updateMany({ _id: { $in: saves.map((save) => save.user) } }, { $inc: { 'counts.saved': -1 } }, { session });
    await Interaction.deleteMany({ targetType: 'post', targetId: post._id }, { session });
    await MediaAsset.updateMany({ attachedPost: post._id }, { $set: { attachedPost: null } }, { session });
    await Visit.updateMany({ linkedPost: post._id }, { $set: { linkedPost: null } }, { session });
    await reversePostAwards(post, session);
  });
}

export async function setReaction(id, viewer, type, enabled) {
  await transaction(async (session) => {
    const post = await Post.findOneAndUpdate({ _id: id, status: 'active' }, { $inc: { revision: 1 } }, { returnDocument: 'after', session });
    if (!post) throw new ApiError(404, 'Post not found.', 'not_found');
    if (type === 'repost' && String(post.author) !== String(viewer)) await lockSocialPair(viewer, post.author, session);
    await assertVisibleAuthor(post.author, viewer, session);
    if (type === 'repost' && !await Spot.exists({ _id: post.spot, status: 'active' }).session(session)) throw new ApiError(404, 'This place is no longer available.', 'not_found');
    if (type === 'helpful' && String(post.author) === String(viewer)) throw new ApiError(400, 'Helpful votes are for other explorers’ contributions.', 'self_vote');
    const key = { user: viewer, targetType: 'post', targetId: post._id, type };
    const exists = await Interaction.exists(key).session(session);
    if ((enabled && exists) || (!enabled && !exists)) return;
    let interaction;
    if (enabled) [interaction] = await Interaction.create([key], { session }); else await Interaction.deleteOne(key, { session });
    const counter = { like: 'likes', helpful: 'helpful', save: 'saves', repost: 'reposts' }[type];
    if (counter) await Post.updateOne({ _id: post._id }, { $inc: { [`counts.${counter}`]: enabled ? 1 : -1 } }, { session });
    if (type === 'save') await User.updateOne({ _id: viewer }, { $inc: { 'counts.saved': enabled ? 1 : -1 } }, { session });
    if (type === 'helpful') {
      const spot = await Spot.findById(post.spot).session(session);
      await awardHelpful(post, spot, viewer, enabled, session);
    }
    if (enabled && ['like', 'helpful'].includes(type)) await queueNotification({ recipient: post.author, sender: viewer, type, key: `${type}:${post._id}:${viewer}`, referenceType: 'post', referenceId: post._id }, session);
  });
  if (type !== 'hide') return getPost(id, viewer);
}

async function feedFilter(query, viewer) {
  if ((query.saved || query.source === 'following') && !viewer) throw new ApiError(401, 'Sign in to view this feed.', 'authentication_required');
  if (query.saved && query.authorId && query.authorId !== String(viewer)) throw new ApiError(403, 'Saved posts are private.', 'forbidden');
  const blocked = await blockedUserIds(viewer);
  const filter = { status: 'active', author: { $nin: blocked } };
  let repostTargets = [];
  if (query.authorId) filter.author.$eq = new mongoose.Types.ObjectId(query.authorId);
  if (query.source === 'following') {
    const followed = (await Follow.find({ follower: viewer, following: { $nin: blocked } }).select('following')).map((item) => item.following);
    const reposts = await Interaction.find({ user: { $in: followed }, targetType: 'post', type: 'repost' }).sort({ createdAt: -1 }).limit(500).select('targetId');
    repostTargets = reposts.map((item) => item.targetId);
    filter.$and = [{ $or: [{ author: { $in: followed } }, { _id: { $in: repostTargets } }] }];
  }
  if (query.repostedBy) {
    await assertVisibleAuthor(query.repostedBy, viewer);
    if (!await User.exists({ _id: query.repostedBy, accountStatus: { $ne: 'deleting' } })) throw new ApiError(404, 'Explorer not found.', 'not_found');
    const reposts = await Interaction.find({ user: query.repostedBy, targetType: 'post', type: 'repost' }).sort({ createdAt: -1 }).limit(500).select('targetId');
    repostTargets = reposts.map((item) => item.targetId);
    (filter.$and ||= []).push({ _id: { $in: repostTargets } });
  }
  if (query.spotId) filter.spot = new mongoose.Types.ObjectId(query.spotId);
  if (query.originalPostId) {
    await getPost(query.originalPostId, viewer);
    filter.originalPost = new mongoose.Types.ObjectId(query.originalPostId);
  }
  if (query.type) filter.type = query.type;
  if (query.category || query.lat !== undefined || query.west !== undefined || query.moods?.length || query.priceRange || query.setting) {
    const placeFilter = mapPlaceFilter({ ...query, q: undefined });
    if (query.spotId) placeFilter._id = new mongoose.Types.ObjectId(query.spotId);
    filter.spot = { $in: await Spot.find(placeFilter).distinct('_id') };
  }
  if (query.mood) {
    const matchingPlaces = await Spot.find({ status: 'active', moods: query.mood }).select('_id');
    (filter.$and ||= []).push({ $or: [{ moods: query.mood }, { spot: { $in: matchingPlaces.map((place) => place._id) } }] });
  }
  if (query.q) {
    const expression = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const places = await Spot.find({ status: 'active', $or: [{ name: expression }, { address: expression }] }).select('_id').limit(1000);
    filter.$or = [{ caption: expression }, { tags: expression }, { spot: { $in: places.map((place) => place._id) } }];
  }
  if (viewer) {
    const records = await Interaction.find({ user: viewer, targetType: 'post', type: { $in: query.saved ? ['save', 'hide'] : ['hide'] } }).select('targetId type');
    filter._id = { $nin: records.filter((record) => record.type === 'hide').map((record) => record.targetId) };
    if (query.saved) filter._id.$in = records.filter((record) => record.type === 'save').map((record) => record.targetId);
  }
  return { filter, repostTargets };
}

export async function feed(query, user) {
  const viewer = user?._id;
  const { filter, repostTargets } = await feedFilter(query, viewer);
  const anchor = query.relatedTo ? await getPost(query.relatedTo, viewer) : null;
  const { cursor: ignoredCursor, limit: ignoredLimit, seed: ignoredSeed, ...filterFields } = query;
  // Bind cursors to every filter without storing the search location or text.
  const key = createHash('sha256').update(JSON.stringify(filterFields)).digest('hex');
  let snapshot; let offset = 0;
  if (query.cursor) {
    try {
      const cursor = JSON.parse(Buffer.from(query.cursor, 'base64url').toString());
      if (!/^[a-f0-9]{24}$/i.test(cursor.id) || !Number.isInteger(cursor.offset) || cursor.offset < 0 || cursor.offset > 500) throw new Error();
      snapshot = await FeedSnapshot.findOne({ _id: cursor.id, viewer: viewer || null, filterKey: key, expiresAt: { $gt: new Date() } });
      if (!snapshot || (query.seed && query.seed !== snapshot.seed)) throw new Error(); offset = cursor.offset;
    } catch { throw new ApiError(400, 'This feed has expired. Refresh to find new stories.', 'invalid_cursor'); }
  } else {
    const seed = query.seed || randomBytes(12).toString('base64url');
    const candidates = await Post.find(filter).sort({ createdAt: -1, _id: -1 }).limit(500).populate('spot', 'category moods location status').lean();
    // An old post can become the newest activity when somebody reposts it.
    // Include at most 500 recent repost targets before ranking, applying the
    // complete visibility/search filter to both pools, then cap the snapshot.
    if (repostTargets.length) {
      const reposted = await Post.find({ $and: [filter, { _id: { $in: repostTargets } }] }).limit(500).populate('spot', 'category moods location status').lean();
      const included = new Set(candidates.map((post) => String(post._id)));
      for (const post of reposted) if (!included.has(String(post._id))) { candidates.push(post); included.add(String(post._id)); }
    }
    if (anchor && !candidates.some((post) => String(post._id) === anchor.id)) {
      const selected = await Post.findOne({ $and: [filter, { _id: anchor.id }] }).populate('spot', 'category moods location status').lean();
      if (selected) candidates.push(selected);
    }
    const followed = viewer ? new Set((await Follow.find({ follower: viewer }).select('following')).map((item) => String(item.following))) : new Set();
    const preferred = new Set((user?.interests || []).map((interest) => interestsToCategories[interest]).filter(Boolean));
    const now = Date.now();
    const saved = viewer ? await Interaction.find({ user: viewer, targetType: 'post', type: 'save' }).sort({ _id: -1 }).limit(100).select('targetId') : [];
    const savedPosts = saved.length ? await Post.find({ _id: { $in: saved.map((item) => item.targetId) }, status: 'active', author: { $nin: filter.author.$nin } }).populate('spot', 'category status').lean() : [];
    const savedCategories = new Set(savedPosts.filter((post) => post.spot?.status === 'active').map((post) => post.spot.category));
    const recent = await Visit.aggregate([
      { $match: { spot: { $in: candidates.map((post) => post.spot?._id).filter(Boolean) }, visitedAt: { $gte: new Date(now - 30 * 86400000) } } },
      { $group: { _id: { spot: '$spot', user: '$user' } } },
      { $group: { _id: '$_id.spot', count: { $sum: 1 } } },
    ]);
    const visitors = new Map(recent.map((item) => [String(item._id), item.count]));
    const activities = query.repostedBy || query.source === 'following' ? await Interaction.aggregate([
      { $match: { type: 'repost', targetType: 'post', targetId: { $in: candidates.map((post) => post._id) }, user: { $in: (query.repostedBy ? [query.repostedBy] : [...followed]).map((id) => new mongoose.Types.ObjectId(id)) } } },
      { $group: { _id: '$targetId', at: { $max: '$createdAt' } } },
    ]) : [];
    const activity = new Map(activities.map((item) => [String(item._id), new Date(item.at).getTime()]));
    const ranked = candidates.filter((post) => post.spot?.status === 'active').map((post) => {
      const score = rankPost(post, { now, source: query.source, followed, preferred, savedCategories, mood: query.mood,
        location: query.lat !== undefined ? [query.lng, query.lat] : null, recentVisitors: visitors.get(String(post.spot._id)) || 0 })
        + refreshVariation(post._id, seed) + relatedScore(post, anchor);
      return { post, score };
    });
    if (anchor || (query.source !== 'following' && !query.authorId && !query.repostedBy && !query.saved)) ranked.sort((a, b) => b.score - a.score || String(b.post._id).localeCompare(String(a.post._id)));
    if (!anchor && (query.repostedBy || query.source === 'following')) {
      const time = (post) => Math.max(new Date(post.createdAt).getTime(), activity.get(String(post._id)) || 0);
      ranked.sort((a, b) => time(b.post) - time(a.post) || String(b.post._id).localeCompare(String(a.post._id)));
    }
    if (anchor) ranked.sort((a, b) => Number(String(b.post._id) === anchor.id) - Number(String(a.post._id) === anchor.id));
    snapshot = await FeedSnapshot.create({ viewer: viewer || null, filterKey: key, seed, ids: ranked.slice(0, 500).map(({ post }) => post._id), expiresAt: new Date(now + 20 * 60000) });
  }
  const posts = [];
  // Recheck visibility on every page: deleted, hidden, unsaved or newly blocked items never leak from a snapshot.
  while (offset < snapshot.ids.length && posts.length < query.limit) {
    const ids = snapshot.ids.slice(offset, offset + (query.limit - posts.length));
    offset += ids.length;
    const found = await Post.find({ $and: [filter, { _id: { $in: ids } }] }).populate(populate);
    const indexed = new Map(found.map((post) => [String(post._id), post]));
    const ordered = ids.map((id) => indexed.get(String(id))).filter(Boolean);
    posts.push(...await serializeMany(ordered, viewer));
  }
  if (posts.length && (query.repostedBy || query.source === 'following')) {
    const blocked = await blockedUserIds(viewer);
    const actors = query.repostedBy ? [query.repostedBy] : (await Follow.find({ follower: viewer, following: { $nin: blocked } }).select('following')).map((item) => item.following);
    const reposts = await Interaction.find({ user: { $in: actors, $nin: blocked }, targetType: 'post', targetId: { $in: posts.map((post) => post.id) }, type: 'repost' })
      .sort({ createdAt: -1 }).limit(500).populate({ path: 'user', select: publicFields, match: { accountStatus: { $ne: 'deleting' } } });
    const byPost = new Map();
    for (const repost of reposts) if (repost.user && !byPost.has(String(repost.targetId))) byPost.set(String(repost.targetId), { ...publicAuthor(repost.user), repostedAt: repost.createdAt });
    for (const post of posts) if (byPost.has(post.id)) post.repostedBy = byPost.get(post.id);
  }
  return { posts, seed: snapshot.seed || null, nextCursor: offset < snapshot.ids.length ? Buffer.from(JSON.stringify({ id: String(snapshot._id), offset })).toString('base64url') : null };
}
