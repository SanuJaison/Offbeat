import mongoose from 'mongoose';
import { Visit } from '../models/Visit.js';
import { Spot } from '../models/Spot.js';
import { Post } from '../models/Post.js';
import { ApiError } from '../middleware/errors.js';
import { distanceMeters } from '../utils/geo.js';
import { reputationPolicy } from '../config/reputation.js';
import { lockReputation, awardConfirmedVisit, reputationSummary } from './reputation.js';
import { assertVisibleAuthor, blockedUserIds, readIdCursor, idCursor } from './social.js';

export function evaluateCheckIn(input, coordinates, now = Date.now()) {
  const observedAt = typeof input.timestamp === 'number' ? input.timestamp : Date.parse(input.timestamp);
  const policy = reputationPolicy.checkIn;
  if (!Number.isFinite(observedAt) || now - observedAt > policy.maxAgeSeconds * 1000 || observedAt - now > policy.maxFutureSeconds * 1000) throw new ApiError(400, 'Get a fresh location reading and try again.', 'location_stale');
  if (input.accuracy > policy.maxAccuracyMeters) throw new ApiError(400, 'Your location reading is too broad. Move outdoors or share without confirmation.', 'location_inaccurate');
  const distance = distanceMeters([input.longitude, input.latitude], coordinates);
  if (distance > policy.maxDistanceMeters) throw new ApiError(400, 'You need to be near this place to confirm a visit. You can still record it without confirmation.', 'location_too_far');
  return { visitedAt: new Date(observedAt), distanceBucket: distance <= 50 ? 'within-50m' : 'within-150m' };
}

export function serializeVisit(visit) {
  const spot = visit.spot;
  return { id: String(visit._id), spot: spot?.name ? { id: String(spot._id), name: spot.name, address: spot.address,
    photos: spot.photos.map((photo) => ({ id: String(photo.asset), url: photo.url })) } : null,
    linkedPostId: visit.linkedPost ? String(visit.linkedPost) : null, verificationStatus: visit.verificationStatus,
    verificationMethod: visit.verificationMethod, visitDay: visit.day, visitedAt: visit.visitedAt, createdAt: visit.createdAt };
}

async function applyPostLink(visit, postId, viewer, session) {
  if (visit.linkedPost && String(visit.linkedPost) !== String(postId)) {
    const error = new ApiError(409, 'This visit is already linked to one of your stories.', 'visit_already_linked');
    error.meta = { existingPostId: String(visit.linkedPost) }; throw error;
  }
  const post = await Post.findOneAndUpdate({ _id: postId, author: viewer, spot: visit.spot, status: 'active' }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
  if (!post) throw new ApiError(400, 'Link your own published story at this same place.', 'invalid_linked_post');
  if (post.visit && String(post.visit) !== String(visit._id)) throw new ApiError(409, 'This story is already linked to a different visit.', 'post_already_linked');
  if (post.visitDate && new Date(post.visitDate).toISOString().slice(0, 10) !== visit.day) throw new ApiError(400, 'The story date needs to match this visit.', 'visit_date_mismatch');
  visit.linkedPost = post._id;
  await Post.updateOne({ _id: post._id }, { $set: { visit: visit._id, visitDate: post.visitDate || new Date(`${visit.day}T12:00:00.000Z`), visitStatus: visit.verificationStatus } }, { session });
}

export async function recordVisit(input, viewer, confirmed = false) {
  let visitId; let alreadyRecorded = false;
  await mongoose.connection.transaction(async (session) => {
    const spot = await Spot.findOneAndUpdate({ _id: input.spotId, status: 'active' }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
    if (!spot) throw new ApiError(404, 'This spot is no longer available.', 'not_found');
    await assertVisibleAuthor(spot.createdBy, viewer, session);
    const evidence = confirmed ? evaluateCheckIn(input, spot.location.coordinates) : null;
    const visitedAt = evidence?.visitedAt || (input.visitedAt ? new Date(input.visitedAt.length === 10 ? `${input.visitedAt}T12:00:00.000Z` : input.visitedAt) : new Date());
    const day = visitedAt.toISOString().slice(0, 10);
    await lockReputation(viewer, session);
    let visit = await Visit.findOne({ user: viewer, spot: spot._id, day }).session(session);
    alreadyRecorded = Boolean(visit);
    if (!visit) visit = new Visit({ user: viewer, spot: spot._id, day, visitedAt });
    if (confirmed) {
      visit.verificationStatus = 'location-confirmed'; visit.verificationMethod = 'foreground-location';
      visit.distanceBucket = evidence.distanceBucket; visit.visitedAt = evidence.visitedAt;
    }
    if (input.linkedPostId || visit.linkedPost) await applyPostLink(visit, input.linkedPostId || visit.linkedPost, viewer, session);
    await visit.save({ session }); visitId = visit._id;
    if (visit.verificationStatus === 'location-confirmed') await awardConfirmedVisit(visit, spot, session);
  });
  const visit = await Visit.findById(visitId).populate('spot', 'name address photos');
  return { visit: serializeVisit(visit), reputation: await reputationSummary(viewer), alreadyRecorded };
}

export async function attachVisitToNewPost(visitId, post, session) {
  const visit = await Visit.findOne({ _id: visitId, user: post.author, spot: post.spot }).session(session);
  if (!visit) throw new ApiError(400, 'Choose your own visit to this place.', 'invalid_visit');
  if (visit.linkedPost && String(visit.linkedPost) !== String(post._id)) throw new ApiError(409, 'This visit already has a linked story.', 'visit_already_linked');
  if (post.visitDate && new Date(post.visitDate).toISOString().slice(0, 10) !== visit.day) throw new ApiError(400, 'The story date needs to match this visit.', 'visit_date_mismatch');
  await Visit.updateOne({ _id: visit._id }, { $set: { linkedPost: post._id } }, { session });
  post.visit = visit._id; post.visitDate = post.visitDate || new Date(`${visit.day}T12:00:00.000Z`); post.visitStatus = visit.verificationStatus;
}

export async function myVisits(viewer, query) {
  const cursor = readIdCursor(query.cursor);
  const results = await Visit.find({ user: viewer, ...(cursor ? { _id: { $lt: cursor } } : {}) }).sort({ _id: -1 }).limit(query.limit + 1).populate('spot', 'name address photos');
  const page = results.slice(0, query.limit);
  return { visits: page.map(serializeVisit), nextCursor: results.length > query.limit ? idCursor(page.at(-1)._id) : null };
}

export async function spotVisits(spotId, viewer) {
  if (!(await Spot.exists({ _id: spotId, status: 'active' }))) throw new ApiError(404, 'Spot not found.', 'not_found');
  const [totalVisits, confirmedVisits, distinct] = await Promise.all([
    Visit.countDocuments({ spot: spotId }), Visit.countDocuments({ spot: spotId, verificationStatus: 'location-confirmed' }), Visit.distinct('user', { spot: spotId }),
  ]);
  const blocked = await blockedUserIds(viewer);
  const visits = await Visit.find({ spot: spotId, linkedPost: { $ne: null }, user: { $nin: blocked } }).sort({ _id: -1 }).limit(50)
    .populate({ path: 'linkedPost', match: { status: 'active' }, select: 'author visitStatus', populate: { path: 'author', select: 'username displayName avatar rank' } });
  const experiences = visits.filter((visit) => visit.linkedPost?.author).slice(0, 12).map((visit) => ({ postId: String(visit.linkedPost._id), visitStatus: visit.linkedPost.visitStatus,
    author: { id: String(visit.linkedPost.author._id), username: visit.linkedPost.author.username, displayName: visit.linkedPost.author.displayName, avatar: visit.linkedPost.author.avatar, rank: visit.linkedPost.author.rank } }));
  return { summary: { totalVisits, confirmedVisits, uniqueVisitors: distinct.length }, experiences };
}
