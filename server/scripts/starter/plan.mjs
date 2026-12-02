import { createHash } from 'node:crypto';
import { starterPeople } from './people.mjs';
import { pointsFor, reputationPolicy } from '../../src/config/reputation.js';
import { summarizeReputation } from '../../src/services/reputation.js';

export const batch = 'offbeat-community-2026-12-v1';
const day = 86400000;
export const recordId = (kind, key) => createHash('sha256').update(`${batch}:${kind}:${key}`).digest('hex').slice(0, 24);
const moodByCategory = { nature: ['peaceful', 'solo'], adventure: ['adventurous', 'spontaneous'], relaxation: ['peaceful', 'romantic'], activities: ['solo', 'spontaneous'], hangouts: ['social', 'spontaneous'], shopping: ['social', 'spontaneous'], 'food-drinks': ['food', 'social'], 'work-study': ['productive', 'peaceful'] };
const captions = [
  'A reminder to leave room for a slower route. The small details here deserve more than a quick glance.',
  'Adding this corner to the collection of places worth looking at twice. A camera and a little curiosity go a long way.',
  'Something for the next unhurried day out. I like a place that gives you a reason to put the phone away after one photo.',
  'Saving this for a day with no packed schedule. The best part of exploring is noticing what you would normally walk past.',
  'A little change of scenery for the camera roll. I am always drawn to the textures and everyday details of a place.',
  'One for the long list of little detours. If you are exploring this area, make space for the surroundings as well as the main view.',
  'A place to slow the scroll and let your curiosity take over. Sharing the view that first caught my attention.',
  'There is more to a place than the usual postcard angle. Keeping this one in the notebook for a future wander.',
  'Following the light and collecting small details. This is the kind of setting that makes me want to sketch instead of hurry.',
  'A new entry in my collection of interesting corners. I would love to hear what details other people notice here.',
  'Keeping the route flexible and the camera ready. This place belongs on a day with enough time to be curious.',
  'A photograph can be the start of a conversation about a place. What would you want to explore around here?',
];
const comments = ['The details in this photo are lovely.', 'Adding this to my places collection.', 'This looks like a good change of scenery.', 'I like seeing a different angle of this place.', 'The colours caught my eye immediately.', 'Saving the location for later.', 'This is why I enjoy browsing other people’s finds.', 'Such an interesting setting.'];
const replies = ['Glad this caught your eye too.', 'There is a lot to notice in the surroundings.', 'Would love to see more perspectives from this area.', 'Thank you — the little details make the photo.'];

export function makeStarterPlan(places, portraits, now = new Date()) {
  if (places.length < 60 || places.some((place) => !place.credit?.sourceUrl || !Number.isFinite(place.coordinates?.latitude))) throw new Error('A verified place catalogue is required.');
  const timestamp = new Date(now).getTime();
  const people = starterPeople(portraits);
  const users = people.map((person, index) => ({ ...person, _id: recordId('user', index), seedBatch: batch,
    email: `${person.username}@profiles.offbeat.invalid`, createdAt: new Date(timestamp - (125 - index % 25) * day).toISOString(),
    avatar: null, followerCount: 0, followingCount: 0, counts: { posts: 0, experiences: 0, saved: 0 } }));
  const spots = places.map((place, index) => ({ ...place, _id: recordId('spot', index), name: place.title,
    normalizedName: place.title.trim().toLowerCase().replace(/\s+/g, ' '),
    description: `${place.title}, in ${place.region}, ${place.country}. A place for curious explorers to share perspectives and useful details.`,
    address: `${place.title}, ${place.region}, ${place.country}`, location: { type: 'Point', coordinates: [place.coordinates.longitude, place.coordinates.latitude] },
    createdBy: users[index % users.length]._id, moods: moodByCategory[place.category] || ['spontaneous'],
    setting: place.category === 'work-study' ? 'indoor' : 'outdoor', priceRange: 'budget',
    tips: 'Check current local access information before planning a visit.',
    createdAt: new Date(timestamp - 95 * day + index * 60000).toISOString(), communityPostCount: 0,
  }));
  const posts = [];
  function addPost(authorIndex, spotIndex, type, ordinal, total) {
    const author = users[authorIndex]; const spot = spots[spotIndex]; const index = posts.length;
    const daysAgo = type === 'spot' ? 94 : 88 - Math.floor(ordinal * 80 / Math.max(1, total - 1));
    const createdAt = new Date(timestamp - daysAgo * day + (authorIndex % 18) * 3600000 + ordinal * 60000).toISOString();
    const post = { _id: recordId('post', index), author: author._id, spot: spot._id, authorIndex, spotIndex, type,
      caption: `${spot.name} · ${spot.region}\n\n${captions[(index * 7 + authorIndex) % captions.length]}\n\n${['Small detours, good stories.', 'A little curiosity goes a long way.', 'Somewhere worth noticing.', 'Keeping this one close.'][authorIndex % 4]}`,
      moods: spot.moods, tags: [spot.country.toLowerCase().replaceAll(' ', '-'), spot.category],
      originalPost: type === 'experience' && index % 4 === 0 ? recordId('post', spotIndex) : null,
      visitDate: null, visitStatus: 'unverified', rating: null,
      counts: { likes: 0, helpful: 0, comments: 0, saves: 0, reposts: 0 }, status: 'active', createdAt, updatedAt: createdAt };
    posts.push(post); author.counts.posts++; if (type === 'experience') author.counts.experiences++;
    spot.communityPostCount++;
  }
  spots.forEach((_, index) => addPost(index % users.length, index, 'spot', 0, 1));
  users.forEach((user, index) => {
    const target = index === 0 ? 45 : index < 10 ? 12 : 3 + (index % 5 === 0 ? 1 : 0);
    const amount = target - user.counts.posts;
    for (let ordinal = 0; ordinal < amount; ordinal++) addPost(index, (index * 11 + ordinal * 13) % spots.length, 'experience', ordinal, amount);
  });
  const follows = []; const followKeys = new Set();
  const follow = (from, to) => {
    const key = `${from}:${to}`; if (from === to || followKeys.has(key)) return;
    followKeys.add(key); users[from].followingCount++; users[to].followerCount++;
    follows.push({ _id: recordId('follow', key), follower: users[from]._id, following: users[to]._id, createdAt: new Date(timestamp - (from % 20 + 1) * day).toISOString() });
  };
  users.forEach((_, index) => { for (let step = 1; step <= 12 + index % 20; step++) follow(index, (index + step * 13) % users.length); if (index % 3) follow(index, 0); });
  const interactions = []; const commentDocs = []; const events = []; const dailyReceived = new Map(); const dailyActor = new Map(); const dailyPublished = new Map();
  function interact(actor, targetType, targetId, type, createdAt) {
    interactions.push({ _id: recordId('reaction', `${actor}:${targetType}:${targetId}:${type}`), user: users[actor]._id, targetType, targetId, type, createdAt, updatedAt: createdAt });
  }
  function event(post, kind, key, createdAt, actor = null) {
    events.push({ _id: recordId('reputation', key), user: post.author, post: post._id, spot: post.spot, category: spots[post.spotIndex].category, kind, key, actor, points: pointsFor(kind), active: true, createdAt });
  }
  posts.forEach((post, index) => {
    const created = new Date(post.createdAt).getTime(); const author = post.authorIndex;
    const pubDay = `${post.author}:${post.createdAt.slice(0, 10)}`;
    if ((dailyPublished.get(pubDay) || 0) < reputationPolicy.limits.contributionPostsPerDay) {
      dailyPublished.set(pubDay, (dailyPublished.get(pubDay) || 0) + 1);
      event(post, post.type, `post:${post._id}`, post.createdAt); event(post, 'photo', `photo:${post._id}:0`, post.createdAt);
    }
    const actors = Array.from({ length: 45 }, (_, offset) => (author + 1 + offset * 17) % users.length).filter((actor) => actor !== author);
    actors.slice(0, 7 + index % 29).forEach((actor, offset) => {
      const when = new Date(Math.min(timestamp - 60000, created + (1 + offset % 5) * day + offset * 60000)).toISOString();
      interact(actor, 'post', post._id, 'like', when); post.counts.likes++;
      if (offset < 4 + index % 11) {
        interact(actor, 'post', post._id, 'helpful', when); post.counts.helpful++;
        const dayKey = `${post.author}:${when.slice(0, 10)}`; const actorKey = `${dayKey}:${actor}`;
        if ((dailyReceived.get(dayKey) || 0) < reputationPolicy.limits.helpfulVotesReceivedPerDay && (dailyActor.get(actorKey) || 0) < reputationPolicy.limits.helpfulVotesPerVoterAuthorPerDay) {
          dailyReceived.set(dayKey, (dailyReceived.get(dayKey) || 0) + 1); dailyActor.set(actorKey, (dailyActor.get(actorKey) || 0) + 1);
          event(post, 'helpful', `helpful:${post._id}:${users[actor]._id}`, when, users[actor]._id);
        }
      }
      if (offset < 2 + index % 5) { interact(actor, 'post', post._id, 'save', when); post.counts.saves++; users[actor].counts.saved++; }
      if (offset < 1 + index % 5) { interact(actor, 'post', post._id, 'repost', when); post.counts.reposts++; }
    });
    for (let number = 0; number < 2 + index % 3; number++) {
      const actor = actors[number]; const when = new Date(Math.min(timestamp - 120000, created + 2 * day + number * 60000)).toISOString();
      const comment = { _id: recordId('comment', `${index}:${number}`), post: post._id, author: users[actor]._id, parentComment: null, depth: 0, content: comments[(index + number) % comments.length], likeCount: 0, isDeleted: false, createdAt: when, updatedAt: when };
      actors.slice(5, 7 + number).forEach((liker) => { interact(liker, 'comment', comment._id, 'like', when); comment.likeCount++; });
      commentDocs.push(comment); post.counts.comments++;
      if (number === 0) {
        commentDocs.push({ _id: recordId('reply', index), post: post._id, author: post.author, parentComment: comment._id, depth: 1, content: replies[index % replies.length], likeCount: 0, isDeleted: false, createdAt: new Date(new Date(when).getTime() + 60000).toISOString() });
        post.counts.comments++;
      }
    }
  });
  users.forEach((user) => {
    const summary = summarizeReputation(events.filter((entry) => entry.user === user._id));
    user.reputationScore = summary.score; user.rank = summary.rank; user.badges = summary.badges;
  });
  return { batch, createdAt: new Date(timestamp).toISOString(), users, spots, posts, follows, interactions, comments: commentDocs, events };
}
