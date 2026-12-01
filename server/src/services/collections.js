import { Collection, CollectionItem } from '../models/Collection.js';
import { Post } from '../models/Post.js';
import { Spot, serializeSpot } from '../models/Spot.js';
import { User } from '../models/User.js';
import { ApiError } from '../middleware/errors.js';
import { blockedUserIds, assertVisibleAuthor, readIdCursor, idCursor } from './social.js';
import { getPostsByIds } from './posts.js';
import { transaction } from './transaction.js';
import { queueNotification } from './notifications.js';

const ownerFields = 'username displayName avatar';
async function availableCollection(id, viewer) {
  const collection = await Collection.findById(id).populate('owner', ownerFields);
  if (!collection?.owner || (collection.visibility !== 'public' && String(collection.owner._id) !== String(viewer))) throw new ApiError(404, 'Collection not found.', 'not_found');
  await assertVisibleAuthor(collection.owner._id, viewer);
  return collection;
}
async function visibleContent(collection, viewer) {
  const items = await CollectionItem.find({ collection: collection._id }).sort({ _id: -1 }).lean();
  const blocked = await blockedUserIds(viewer);
  const postIds = items.filter((item) => item.type === 'post').map((item) => item.target);
  const spotIds = items.filter((item) => item.type === 'spot').map((item) => item.target);
  const posts = await Post.find({ _id: { $in: postIds }, status: 'active', author: { $nin: blocked } }).select('media spot').populate('spot', 'status');
  const spots = await Spot.find({ _id: { $in: spotIds }, status: 'active', createdBy: { $nin: blocked } }).select('photos');
  const postMap = new Map(posts.filter((post) => post.spot?.status === 'active').map((post) => [String(post._id), post]));
  const spotMap = new Map(spots.map((spot) => [String(spot._id), spot]));
  const visible = items.filter((item) => (item.type === 'post' ? postMap : spotMap).has(String(item.target)));
  let coverImage = null;
  for (const item of visible) {
    const resource = (item.type === 'post' ? postMap : spotMap).get(String(item.target));
    const photo = (resource.media || resource.photos)?.[0]; if (photo) { coverImage = { url: photo.url }; break; }
  }
  return { items: visible, postCount: postMap.size, spotCount: spotMap.size, coverImage };
}
async function serializeCollection(collection, viewer, selected = {}) {
  const content = await visibleContent(collection, viewer);
  const canEdit = String(collection.owner._id) === String(viewer);
  return { id: String(collection._id), owner: { id: String(collection.owner._id), username: collection.owner.username, displayName: collection.owner.displayName, avatar: collection.owner.avatar },
    title: collection.title, description: collection.description, visibility: collection.visibility, coverImage: content.coverImage, postCount: content.postCount, spotCount: content.spotCount,
    canEdit, createdAt: collection.createdAt, updatedAt: collection.updatedAt,
    ...(canEdit && selected.postId ? { containsPost: content.items.some((item) => item.type === 'post' && String(item.target) === selected.postId) } : {}),
    ...(canEdit && selected.spotId ? { containsSpot: content.items.some((item) => item.type === 'spot' && String(item.target) === selected.spotId) } : {}) };
}

export async function getCollection(id, viewer) { return serializeCollection(await availableCollection(id, viewer), viewer); }
export async function listCollections(query, viewer, owner) {
  if (owner && !(await User.exists({ _id: owner }))) throw new ApiError(404, 'Explorer not found.', 'not_found');
  if (owner) await assertVisibleAuthor(owner, viewer);
  const filter = { owner: owner || { $nin: await blockedUserIds(viewer) } };
  if (!owner || String(owner) !== String(viewer)) filter.visibility = 'public';
  if (query.q) filter.title = { $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const cursor = readIdCursor(query.cursor); if (cursor) filter._id = { $lt: cursor };
  const records = await Collection.find(filter).sort({ _id: -1 }).limit(query.limit + 1).populate('owner', ownerFields);
  const page = records.slice(0, query.limit);
  return { collections: await Promise.all(page.filter((record) => record.owner).map((record) => serializeCollection(record, viewer, query))), nextCursor: records.length > query.limit ? idCursor(page.at(-1)._id) : null };
}
export async function createCollection(input, viewer) { const collection = await Collection.create({ ...input, owner: viewer }); return getCollection(collection._id, viewer); }
export async function updateCollection(id, input, viewer) {
  const collection = await Collection.findOneAndUpdate({ _id: id, owner: viewer }, { $set: input, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true });
  if (!collection) throw new ApiError(404, 'Collection not found.', 'not_found'); return getCollection(id, viewer);
}
export async function deleteCollection(id, viewer) {
  await transaction(async (session) => {
    const deleted = await Collection.findOneAndDelete({ _id: id, owner: viewer }, { session });
    if (!deleted) throw new ApiError(404, 'Collection not found.', 'not_found');
    await CollectionItem.deleteMany({ collection: id }, { session });
  });
}
export async function setCollectionItem(id, target, type, enabled, viewer) {
  await transaction(async (session) => {
    const collection = await Collection.findOneAndUpdate({ _id: id, owner: viewer }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
    if (!collection) throw new ApiError(404, 'Collection not found.', 'not_found');
    const key = { collection: collection._id, target, type }; const existing = await CollectionItem.findOne(key).session(session);
    if (!enabled) { if (existing) await CollectionItem.deleteOne({ _id: existing._id }, { session }); return; }
    if (existing) return;
    // Permanently removed content must not consume hidden capacity. Blocks remain reversible.
    const entries = await CollectionItem.find({ collection: id }).session(session);
    const activePosts = await Post.find({ _id: { $in: entries.filter((item) => item.type === 'post').map((item) => item.target) }, status: 'active' }).select('_id').session(session);
    const activeSpots = await Spot.find({ _id: { $in: entries.filter((item) => item.type === 'spot').map((item) => item.target) }, status: 'active' }).select('_id').session(session);
    const active = new Set([...activePosts, ...activeSpots].map((item) => String(item._id)));
    const stale = entries.filter((item) => !active.has(String(item.target))).map((item) => item._id);
    if (stale.length) await CollectionItem.deleteMany({ _id: { $in: stale }, collection: id }, { session });
    if (entries.length - stale.length >= 500) throw new ApiError(400, 'Keep each collection under 500 items.', 'collection_full');
    const resource = await (type === 'post' ? Post : Spot).findOne({ _id: target, status: 'active' }).session(session);
    if (!resource) throw new ApiError(404, 'That item is no longer available.', 'not_found');
    const author = type === 'post' ? resource.author : resource.createdBy;
    await assertVisibleAuthor(author, viewer, session);
    if (type === 'post' && !(await Spot.exists({ _id: resource.spot, status: 'active' }).session(session))) throw new ApiError(404, 'That place is no longer available.', 'not_found');
    const [item] = await CollectionItem.create([key], { session });
    if (collection.visibility === 'public') await queueNotification({ recipient: author, sender: viewer, type: 'collection', key: `collection:${collection._id}:${type}:${target}`, referenceType: 'collection', referenceId: collection._id }, session);
  });
  return getCollection(id, viewer);
}
export async function collectionItems(id, viewer, query, type) {
  const collection = await availableCollection(id, viewer); const content = await visibleContent(collection, viewer); const cursor = readIdCursor(query.cursor);
  const candidates = content.items.filter((item) => item.type === type && (!cursor || String(item._id) < String(cursor)));
  const page = candidates.slice(0, query.limit); const ids = page.map((item) => item.target);
  let records;
  if (type === 'post') records = await getPostsByIds(ids, viewer);
  else {
    const spots = await Spot.find({ _id: { $in: ids }, status: 'active' }).populate('createdBy', ownerFields);
    const indexed = new Map(spots.map((spot) => [String(spot._id), spot])); records = ids.map((spotId) => indexed.get(String(spotId))).filter(Boolean).map(serializeSpot);
  }
  return { [type === 'post' ? 'posts' : 'spots']: records, nextCursor: candidates.length > query.limit ? idCursor(page.at(-1)._id) : null };
}
