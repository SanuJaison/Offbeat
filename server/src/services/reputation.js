import { User } from '../models/User.js';
import { ReputationEvent } from '../models/ReputationEvent.js';
import { reputationPolicy, pointsFor } from '../config/reputation.js';
import { ApiError } from '../middleware/errors.js';
import { readIdCursor, idCursor } from './social.js';

export function summarizeReputation(events) {
  const active = events.filter((event) => event.active);
  const score = Math.max(0, active.reduce((sum, event) => sum + event.points, 0));
  const rank = [...reputationPolicy.ranks].reverse().find((item) => score >= item.minScore).title;
  const contributions = active.filter((event) => ['spot', 'experience', 'confirmed_visit'].includes(event.kind));
  const distinct = (items) => new Set(items.map((item) => String(item.spot))).size;
  const useful = active.filter((event) => event.kind === 'helpful');
  const badges = [];
  if (distinct(contributions) >= 3) badges.push('hidden-gem-hunter');
  if (distinct(contributions.filter((event) => event.category === 'food-drinks')) >= 3) badges.push('food-explorer');
  if (distinct(contributions.filter((event) => event.category === 'nature')) >= 3) badges.push('nature-lover');
  if (useful.length >= 10 && new Set(useful.map((event) => String(event.actor))).size >= 3) badges.push('community-favourite');
  if (active.filter((event) => event.kind === 'photo').length >= 6) badges.push('photography-enthusiast');
  return { score, rank, badges };
}

export async function lockReputation(user, session) {
  const result = await User.updateOne({ _id: user }, { $inc: { reputationRevision: 1 } }, { session });
  if (!result.matchedCount) throw new ApiError(404, 'Explorer not found.', 'not_found');
}

async function recompute(user, session) {
  const summary = summarizeReputation(await ReputationEvent.find({ user, active: true }).session(session).lean());
  await User.updateOne({ _id: user }, { $set: { reputationScore: summary.score, rank: summary.rank, badges: summary.badges } }, { session });
  return summary;
}

function dayStart() { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); }
const eventFields = (post, spot) => ({ user: post.author, post: post._id, spot: spot._id, category: spot.category });

export async function awardPublishedPost(post, spot, session) {
  if (!['spot', 'experience'].includes(post.type)) return;
  await lockReputation(post.author, session);
  if (await ReputationEvent.exists({ key: `post:${post._id}` }).session(session)) return;
  const credited = await ReputationEvent.countDocuments({ user: post.author, kind: { $in: ['spot', 'experience'] }, createdAt: { $gte: dayStart() } }).session(session);
  if (credited >= reputationPolicy.limits.contributionPostsPerDay) return;
  const fields = eventFields(post, spot);
  await ReputationEvent.create([{ ...fields, kind: post.type, key: `post:${post._id}`, points: pointsFor(post.type) }], { session });
  for (let index = 0; index < Math.min(post.media.length, reputationPolicy.limits.photosPerPost); index++) {
    await ReputationEvent.create([{ ...fields, kind: 'photo', key: `photo:${post._id}:${index}`, points: pointsFor('photo') }], { session });
  }
  await recompute(post.author, session);
}

export async function syncPhotoAwards(post, spot, session) {
  await lockReputation(post.author, session);
  if (!(await ReputationEvent.exists({ key: `post:${post._id}`, active: true }).session(session))) return;
  const count = Math.min(post.media.length, reputationPolicy.limits.photosPerPost);
  for (let index = 0; index < reputationPolicy.limits.photosPerPost; index++) {
    const key = `photo:${post._id}:${index}`;
    const existing = await ReputationEvent.findOne({ key }).session(session);
    if (index < count) {
      if (existing) await ReputationEvent.updateOne({ key }, { $set: { active: true, reversedAt: null, reversalReason: null } }, { session });
      else await ReputationEvent.create([{ ...eventFields(post, spot), kind: 'photo', key, points: pointsFor('photo') }], { session });
    } else if (existing?.active) await ReputationEvent.updateOne({ key }, { $set: { active: false, reversedAt: new Date(), reversalReason: 'Photo removed' } }, { session });
  }
  await recompute(post.author, session);
}

export async function awardHelpful(post, spot, actor, enabled, session) {
  if (String(post.author) === String(actor)) throw new ApiError(400, 'Helpful points require another explorer.', 'self_vote');
  await lockReputation(post.author, session);
  const key = `helpful:${post._id}:${actor}`;
  const existing = await ReputationEvent.findOne({ key }).session(session);
  if (existing) {
    await ReputationEvent.updateOne({ key }, { $set: { active: enabled, reversedAt: enabled ? null : new Date(), reversalReason: enabled ? null : 'Helpful vote removed' } }, { session });
  } else if (enabled) {
    const day = { user: post.author, kind: 'helpful', createdAt: { $gte: dayStart() } };
    const perActor = await ReputationEvent.countDocuments({ ...day, actor }).session(session);
    const received = await ReputationEvent.countDocuments(day).session(session);
    if (perActor < reputationPolicy.limits.helpfulVotesPerVoterAuthorPerDay && received < reputationPolicy.limits.helpfulVotesReceivedPerDay) {
      await ReputationEvent.create([{ ...eventFields(post, spot), kind: 'helpful', key, actor, points: pointsFor('helpful') }], { session });
    }
  }
  await recompute(post.author, session);
}

export async function reversePostAwards(post, session) {
  await lockReputation(post.author, session);
  await ReputationEvent.updateMany({ post: post._id, active: true }, { $set: { active: false, reversedAt: new Date(), reversalReason: 'Post removed' } }, { session });
  await recompute(post.author, session);
}

export async function awardConfirmedVisit(visit, spot, session) {
  // Called with the same user lock held by the visit transaction.
  const key = `visit:${visit.user}:${spot._id}`;
  if (!(await ReputationEvent.exists({ key }).session(session))) {
    await ReputationEvent.create([{ user: visit.user, spot: spot._id, category: spot.category, visit: visit._id, kind: 'confirmed_visit', key, points: pointsFor('confirmed_visit') }], { session });
  }
  await recompute(visit.user, session);
}

export async function reputationSummary(userId) {
  const user = await User.findById(userId).select('reputationScore rank badges');
  if (!user) throw new ApiError(404, 'Explorer not found.', 'not_found');
  const next = reputationPolicy.ranks.find((item) => item.minScore > user.reputationScore);
  return { score: user.reputationScore, rank: user.rank, badges: user.badges, nextRank: next ? { ...next, remaining: next.minScore - user.reputationScore } : null };
}

export async function reputationLedger(userId, query) {
  const cursor = readIdCursor(query.cursor);
  const events = await ReputationEvent.find({ user: userId, ...(cursor ? { _id: { $lt: cursor } } : {}) }).sort({ _id: -1 }).limit(query.limit + 1);
  const page = events.slice(0, query.limit);
  return { ...await reputationSummary(userId), policy: reputationPolicy,
    events: page.map((event) => ({ id: String(event._id), kind: event.kind, label: reputationPolicy.scores.find((item) => item.id === event.kind).label,
      points: event.points, active: event.active, postId: event.post ? String(event.post) : null,
      createdAt: event.createdAt, reversedAt: event.reversedAt, reversalReason: event.reversalReason })),
    nextCursor: events.length > query.limit ? idCursor(page.at(-1)._id) : null };
}
