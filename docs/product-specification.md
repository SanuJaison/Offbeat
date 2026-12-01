# OFFBEAT
## Product Specification & Feature Architecture

**Product:** Offbeat

**Platform:** Android and iOS

**Product type:** Place-focused social discovery platform

**Development approach:** React Native + Node.js + MongoDB

**Initial scope:** Medium-sized, full-stack application

**Tagline:** Discover places. Share experiences. Find your somewhere.

---

# 1. Product Vision

Offbeat is a community-driven social platform where people discover interesting places, share their experiences, and help others find places worth visiting.

Unlike traditional social networks, where the primary focus is people and their personal lives, Offbeat focuses on physical places and experiences.

Users can discover:
- Interesting cafes and restaurants.
- Peaceful places to spend time alone.
- Places to hang out with friends.
- Hidden destinations and scenic viewpoints.
- Study and work-friendly locations.
- Affordable food spots.
- Adventure and recreational locations.
- Other interesting places worth exploring.

Users can share photographs, videos, descriptions, suggestions, ratings and personal experiences.

Other users can interact with these posts, visit the locations, share their own experiences and connect with the original contributors.

## Core principle

Offbeat should reward meaningful contributions rather than popularity alone.

# 2. Target Audience

Offbeat is designed for:

- Students looking for study spots and hangouts.
- Friends searching for places to spend time together.
- Solo explorers.
- Travellers looking for lesser-known destinations.
- Food enthusiasts discovering restaurants and cafes.
- Local residents sharing useful places.
- People who enjoy discovering new experiences.

The platform should be open to everyone.

# 3. Core Product Structure

Offbeat consists of five major systems.

1. Place Discovery System
2. Social Content System
3. Visit & Experience System
4. User Reputation System
5. Community Interaction System

These systems should work together rather than operate as separate applications.

# 4. Main Navigation

The mobile application will have five primary navigation tabs.

| Tab | Purpose |
|---|---|
| Discover | Personalized social feed |
| Explore | Search and discover places |
| Create | Publish posts and experiences |
| Messages | Private conversations |
| Profile | User information and activity |

## 4.1 Discover

The main home feed.

It contains three content sources:

**Following**
- Posts from followed users.
- New experiences from followed contributors.
- Recent activity from the community.

**Recommended**
- Places matching user interests.
- Posts related to selected moods.
- Similar places to previously saved locations.
- Relevant content based on interactions.

**Trending**
- Popular posts.
- Frequently visited places.
- Highly appreciated experiences.
- Trending destinations in selected areas.

The feed should combine these sources instead of relying exclusively on one algorithm.

## 4.2 Explore

The main place-discovery section.

Features:
- Search places and experiences.
- Browse categories.
- Discover nearby places.
- Explore trending locations.
- Filter by budget, mood and distance.
- View places on an interactive map.
- Discover user-created collections.

## 4.3 Create

Users can create two primary types of content:

**A. Spot post**

Introduces a location to the community.

Required information:
- Spot name.
- Location.
- Category.
- At least one photograph or other supported media.
- Description.

Optional information:
- Price range.
- Amenities.
- Recommended activities.
- Best time to visit.
- Personal suggestions.

**B. Experience post**

Shares an individual's experience at an existing location.

Information:
- Selected location.
- Photographs or videos.
- Experience description.
- Recommendations.
- Visit date.
- Optional mood and ratings.

Experience posts can optionally be linked to an original community post.

## 4.4 Messages

Private communication between users.

Initial features:
- One-to-one conversations.
- Text messages.
- Shared post links.
- Shared location links.
- Message notifications.

Group conversations can be introduced later.

## 4.5 Profile

Each user has a public profile containing:

- Profile photograph.
- Username and display name.
- Biography.
- Followers and following.
- Reputation title.
- Achievement badges.
- Published posts.
- Shared experiences.
- Saved collections.

# 5. Place Discovery System

This is one of Offbeat's most important systems.

## 5.1 Place Categories

Initial categories:

| Category | Examples |
|---|---|
| Food & Drinks | Restaurants, cafes, bakeries |
| Work & Study | Libraries, workspaces |
| Nature | Parks, waterfalls, viewpoints |
| Hangouts | Gaming zones, entertainment |
| Adventure | Trekking, camping |
| Relaxation | Peaceful spots, beaches |
| Shopping | Markets, shopping destinations |
| Activities | Sports, fitness, recreation |
| Other | Community-submitted categories |

Categories should be configurable rather than hardcoded throughout the application.

## 5.2 Mood-Based Discovery

Users should be able to find places according to what they feel like doing.

Initial moods:

- Peaceful.
- Adventurous.
- Romantic.
- Social.
- Solo time.
- Food craving.
- Productive.
- Spontaneous.

A user can select multiple moods.

Additional filters:
- Budget.
- Distance.
- Category.
- Indoor or outdoor.
- Open or closed, when reliable operating information is available.

The recommendation engine initially uses category, mood, distance and community engagement.

Advanced personalization can be introduced later.

## 5.3 Place Detail Page

Each physical location should have one canonical place record.

Its detail page contains:

- Place name and photographs.
- Category.
- Location and directions.
- Description.
- Amenities.
- Price information.
- Community experiences.
- Original posts.
- Visitor experiences.
- Saved count.
- Helpful feedback.
- Related places.

Important: One cafe should not become ten different places just because ten users posted about it.

The application should connect multiple posts and experiences to the same canonical location.

# 6. Social Content System

## 6.1 Posts

Supported post types:

- Original spot introduction.
- Personal experience.
- Visit update.
- General recommendation.

Post interactions:
- Like.
- Helpful reaction.
- Comment.
- Reply.
- Share.
- Save.
- Report.

Posts should support multiple images.

Videos can be included after the initial photo-based implementation.

## 6.2 Comments and Replies

Users can:
- Comment on posts.
- Reply to comments.
- Like comments.
- Delete their own comments.
- Report inappropriate comments.

The initial version should support threaded replies with a reasonable nesting limit.

## 6.3 Sharing and Reposting

Users should be able to share an existing post.

Two different actions:

**Share:** Send or repost a reference to an existing post while preserving the original author's attribution.

**Share your experience:** Create a new post connected to the original location or post.

The second action is particularly important to Offbeat.

# 7. Visit & Experience System

This should be one of the platform's signature features.

## 7.1 Visit Flow

1. User discovers a place.
2. User visits the location.
3. User opens the place or original post.
4. User selects "I've been here".
5. User chooses whether to share an experience.
6. User uploads photographs and writes their experience.
7. The experience appears under the original location.

## 7.2 Visit Verification

Support three visit states:

**Unverified experience**

Anyone can share an experience without proving they physically visited the location.

**Location-confirmed visit**

The user explicitly checks in while physically near the location, with permission.

**Community-confirmed experience**

Other community members can provide feedback about the experience. This should be supplementary evidence, not an automatic verification mechanism.

A GPS check-in is a useful signal, but should not be treated as absolute proof.

Privacy rules:
- Never continuously track users.
- Request foreground location permission only when needed.
- Don't expose a user's exact historical coordinates.
- Allow users to share experiences without location verification.

## 7.3 Original Post Connection

When someone visits a location introduced by another user, their experience can reference the original post.

The original post can show:
- Number of linked experiences.
- Visitor photographs.
- Recent experiences.
- Community feedback.

This creates a growing history of experiences around each location.

# 8. Reputation & Achievement System

The reputation system should distinguish between popularity and trustworthiness.

Followers and likes should not directly determine trust titles.

## 8.1 Reputation Signals

Positive reputation signals:

- Publishing useful original spot posts.
- Sharing genuine visit experiences.
- Receiving helpful votes.
- Providing useful photographs.
- Contributing accurate place information.
- Answering community questions.
- Maintaining a positive moderation history.

Negative signals:

- Repeated spam.
- Misleading location information.
- Fake visit claims.
- Repeated duplicate posts.
- Confirmed community guideline violations.

## 8.2 User Titles

Initial title progression:

| Level | Title | Meaning |
|---|---|---|
| 1 | Newcomer | Starting out |
| 2 | Contributor | Regularly sharing useful content |
| 3 | Explorer | Documenting different places |
| 4 | Local Guide | Strong local contributions |
| 5 | Trusted Guide | Established contribution history |

Reputation should use a transparent scoring system.

Example initial scoring proposal:

| Activity | Points |
|---|---:|
| Approved original spot contribution | +10 |
| Approved experience post | +5 |
| Useful photo contribution | +2 |
| Helpful vote received | +2 |
| Verified visit | +5 |
| Useful discussion answer | +2 |
| Confirmed spam or abuse | Penalty |

Apply limits to prevent repeated low-effort actions from farming points.

These values are starting configuration, not final rules.

## 8.3 Achievement Badges

Separate achievements from user ranks.

Examples:

- Hidden Gem Hunter.
- Food Explorer.
- Nature Lover.
- Community Favourite.
- Weekend Explorer.
- Early Explorer.
- Photography Enthusiast.

A user can have multiple badges.

## 8.4 Popularity vs Trust

Maintain separate statistics:

- Followers: Social reach.
- Likes: Popularity.
- Helpful votes: Perceived usefulness.
- Verified visits: Visit evidence.
- Reputation score: Contribution history.
- Moderation record: Community safety.

Never represent a high follower count as a trust guarantee.

# 9. Collections

Users can create custom collections of places and posts.

Examples:
- Best Cafes in Kochi.
- Places to Visit with Friends.
- Weekend Plans.
- Peaceful Study Spots.
- Budget-Friendly Restaurants.

Features:
- Create and edit collections.
- Add and remove posts.
- Public or private visibility.
- Share collections.
- Follow public collections, potentially in a later release.

# 10. Notifications

Notification types:

- New followers.
- Post likes.
- Helpful votes.
- Comments.
- Replies.
- Mentions.
- New messages.
- Experience linked to your original post.
- Collection interactions.

Users should be able to control notification preferences.

# 11. Backend Architecture

## Technology Stack

| Layer | Technology |
|---|---|
| Mobile frontend | React Native |
| Development environment | Expo |
| Navigation | Expo Router |
| UI | StyleSheet / NativeWind |
| Backend | Node.js |
| API | Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT + bcrypt |
| Media storage | Cloudinary |
| Location | Expo Location |
| Maps | Google Maps SDK or Mapbox |
| Real-time communication | Socket.IO |
| Push notifications | Expo Notifications |
| API testing | Postman |

## Architecture

Mobile Application → Express REST API → Service / Business Logic → MongoDB

External integrations:
- Cloudinary for media.
- Maps provider for map display and directions.
- Expo push service for notifications.
- Socket.IO for real-time messaging.

Use modular routes, controllers, models and middleware.

Avoid creating excessive abstractions for a medium-sized application.

# 12. Database Design

Initial MongoDB collections:

## User

- _id
- username
- email
- passwordHash
- displayName
- bio
- avatar
- interests[]
- followers[]
- following[]
- reputationScore
- rank
- badges[]
- createdAt

## Spot

- _id
- name
- description
- category
- coordinates
- address
- photos[]
- amenities[]
- moods[]
- priceRange
- createdBy
- status
- createdAt

Coordinates should use GeoJSON Point format and a geospatial index.

## Post

- _id
- author
- spot
- originalPost
- type
- caption
- media[]
- moods[]
- tags[]
- visitDate
- visitStatus
- likeCount
- helpfulCount
- commentCount
- createdAt

## Comment

- _id
- post
- author
- parentComment
- content
- likeCount
- createdAt

## Visit

- _id
- user
- spot
- linkedPost
- verificationStatus
- verificationMethod
- visitedAt
- createdAt

## Collection

- _id
- owner
- title
- description
- coverImage
- posts[]
- visibility
- createdAt

## Follow

- _id
- follower
- following
- createdAt

## Interaction

- _id
- user
- targetType
- targetId
- interactionType
- createdAt

## Notification

- _id
- recipient
- sender
- type
- referenceId
- isRead
- createdAt

## Conversation

- _id
- participants[]
- lastMessage
- updatedAt

## Message

- _id
- conversation
- sender
- content
- media
- createdAt

## Report

- _id
- reporter
- targetType
- targetId
- reason
- description
- status
- createdAt

Additional reputation event records should be maintained separately so points can be audited and recalculated.

Use database indexes for frequently searched fields, unique usernames, geospatial searches and feed queries.

Avoid embedding unlimited followers, comments or messages inside a single document.

# 13. API Architecture

Base URL: /api

## Authentication
- POST /auth/register
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- GET /auth/me

## Users
- GET /users/:username
- PATCH /users/me
- GET /users/:id/followers
- GET /users/:id/following
- POST /users/:id/follow
- DELETE /users/:id/follow

## Spots
- POST /spots
- GET /spots
- GET /spots/:id
- PATCH /spots/:id
- DELETE /spots/:id
- GET /spots/nearby
- GET /spots/:id/posts

## Posts
- POST /posts
- GET /posts/:id
- PATCH /posts/:id
- DELETE /posts/:id
- GET /posts/feed
- GET /posts/trending
- POST /posts/:id/share
- POST /posts/:id/experience

## Interactions
- POST /posts/:id/like
- DELETE /posts/:id/like
- POST /posts/:id/helpful
- DELETE /posts/:id/helpful
- POST /posts/:id/comments
- GET /posts/:id/comments

## Visits
- POST /visits/check-in
- POST /visits
- GET /spots/:id/visits
- GET /users/:id/visits

## Collections
- POST /collections
- GET /collections/:id
- PATCH /collections/:id
- DELETE /collections/:id
- POST /collections/:id/posts
- DELETE /collections/:id/posts/:postId

## Messages
- GET /conversations
- POST /conversations
- GET /conversations/:id/messages
- POST /conversations/:id/messages

## Notifications
- GET /notifications
- PATCH /notifications/:id/read
- PATCH /notifications/read-all

## Reports
- POST /reports

These are proposed endpoints; authorization, validation and pagination must be applied to the appropriate routes.

# 14. Feed Recommendation Logic

Start with a simple scoring system rather than machine learning.

Potential ranking signals:

- Relationship to followed users.
- Similarity to selected interests.
- Matching moods and categories.
- Distance from the selected discovery location.
- Recent engagement.
- Helpful votes.
- Recency.
- Content quality and moderation status.

Keep separate feed sources for:
- Following.
- Recommended.
- Trending.

Do not let likes alone dominate the feed.

Use pagination and avoid returning duplicate posts.

# 15. Safety, Moderation & Privacy

Because Offbeat involves public locations and social interaction, safety is essential.

Initial requirements:

- Report posts, comments and users.
- Block users.
- Hide or mute content.
- Remove inappropriate media.
- Validate uploaded files.
- Prevent spam and repeated interactions.
- Protect private messages.
- Enforce authorization on every protected operation.
- Avoid exposing private user location history.
- Avoid publishing private residences or sensitive locations without appropriate consent.
- Allow users to delete their own posts and accounts.

Add moderation tools and an administrative interface when the community starts growing.

# 16. MVP Development Roadmap

The first release should be useful without implementing every possible social feature.

## Phase 1 — Foundation

- Expo project setup.
- Navigation structure.
- Authentication.
- User profiles.
- Backend setup.
- MongoDB connection.
- Image upload integration.

## Phase 2 — Place Discovery

- Create spots.
- Browse spots.
- Search and category filters.
- Nearby discovery.
- Map integration.
- Spot detail pages.

## Phase 3 — Social Features

- Create posts.
- Photo uploads.
- Feed.
- Likes and helpful votes.
- Comments and replies.
- Follow and unfollow.
- Saved posts.

## Phase 4 — Experiences & Reputation

- Visit functionality.
- Location-confirmed visits.
- Linked experiences.
- Reputation points.
- User ranks.
- Achievement badges.

## Phase 5 — Community Features

- Collections.
- Notifications.
- Direct messaging.
- Trending content.
- Recommendation improvements.

## Phase 6 — Polish

- Loading and empty states.
- Error handling.
- Offline-friendly saved content.
- Performance optimization.
- Security testing.
- UI refinement.
- Android testing and iOS compatibility testing.

# 17. Features to Avoid in the First Release

To prevent scope creep, postpone:

- AI-powered recommendations.
- Video-first feeds.
- Live streaming.
- Group messaging.
- Complex route planning.
- Business advertising.
- Paid subscriptions.
- Advanced location tracking.
- Gamified competitions.
- Automated image recognition.

These can be considered after the core product is working.

# 18. MVP Success Criteria

The first version should allow a user to:

1. Register and create a profile.
2. Discover places and experiences.
3. Search and filter locations.
4. Create a new spot.
5. Publish an experience with photographs.
6. Follow other contributors.
7. Interact with posts.
8. Visit and link their own experience to an existing post.
9. Save interesting places.
10. Earn contribution-based reputation and badges.

All core features should work with real backend data, not just mock content.

# 19. Product Identity

**Name:** Offbeat

**Product category:** Place-focused social discovery.

**Core experience:** Discover places through real people's experiences.

**Differentiator:** Community-linked visit experiences and contribution-based reputation.

**Product philosophy:** Useful contributions matter more than popularity.

**Initial launch approach:** Start with a concentrated local community, establish useful place information, and gradually expand to more locations.

---

# Final Product Definition

Offbeat is a social discovery platform built around places, experiences and people.

Users discover interesting locations, share their own experiences, connect with other explorers, and build a reputation through genuine contributions.

The goal isn't simply to help people find a location.

It's to help them find a place that matches what they want to experience.
