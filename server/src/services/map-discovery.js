import mongoose from 'mongoose';
import { Spot, serializeSpot } from '../models/Spot.js';
import { Interaction } from '../models/Social.js';
import { blockedUserIds } from './social.js';
import { publicAuthor } from './posts.js';
import { mapPlaceFilter } from './discovery-filter.js';

const asId = (value) => new mongoose.Types.ObjectId(String(value));

export async function mapDiscovery(query, viewer) {
  const blocked = (await blockedUserIds(viewer)).map(asId);
  const hidden = viewer ? await Interaction.find({ user: viewer, targetType: 'post', type: 'hide' }).select('targetId') : [];
  const postFilter = { status: 'active', author: { $nin: blocked }, _id: { $nin: hidden.map((item) => item.targetId) } };
  const results = await Spot.aggregate([
    { $match: mapPlaceFilter(query) },
    { $sort: { _id: -1 } },
    { $lookup: {
      from: 'posts', let: { place: '$_id' }, pipeline: [
        { $match: { ...postFilter, $expr: { $eq: ['$spot', '$$place'] } } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $group: { _id: '$author', postId: { $first: '$_id' }, postCount: { $sum: 1 }, latestAt: { $first: '$createdAt' } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user', pipeline: [
          { $match: { accountStatus: { $ne: 'deleting' } } },
          { $project: { username: 1, displayName: 1, avatar: 1, rank: 1, reputationScore: 1 } },
        ] } },
        { $unwind: '$user' },
        { $sort: { latestAt: -1, _id: 1 } },
        { $facet: {
          authors: [{ $limit: 6 }],
          totals: [{ $group: { _id: null, posts: { $sum: '$postCount' }, authors: { $sum: 1 } } }],
        } },
      ], as: 'stories',
    } },
    { $unwind: '$stories' },
    { $match: { 'stories.authors.0': { $exists: true } } },
    { $limit: query.limit + 1 },
  ]);
  const spots = results.slice(0, query.limit).map((spot) => ({
    ...serializeSpot(spot),
    postCount: spot.stories.totals[0]?.posts || 0,
    authorCount: spot.stories.totals[0]?.authors || 0,
    authors: spot.stories.authors.map((item) => ({ ...publicAuthor(item.user), postId: String(item.postId), postCount: item.postCount })),
  }));
  return { spots, truncated: results.length > query.limit };
}
