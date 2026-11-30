# Offbeat

Discover places. Share experiences. Find your somewhere.

Offbeat is a place-focused social discovery app for Android and iOS. People share real
places and real experiences, and the app keeps one canonical record per physical place so
the same cafe doesn't become ten different spots.

This repository contains two apps:

| Folder | What it is | Stack |
| --- | --- | --- |
| `server/` | REST API | Node.js, Express, MongoDB, Mongoose, JWT |
| `mobile/` | Mobile app | Expo, Expo Router, React Native |

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- Expo Go on a physical phone (same Wi-Fi as this computer) for testing the mobile app
- A Cloudinary account for production media; development falls back to local disk
- About 100 MB of disk for the photo-screening model, downloaded once on first upload

## Run the API

```powershell
cd server
npm install
Copy-Item .env.example .env   # then fill in the values
npm run dev
```

The API is served under `http://localhost:4000/api`. Check it with:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

### Verify the API

```powershell
npm run smoke
```

Runs 85 end-to-end checks against the configured database and deletes everything it creates.
The auth suite covers registration, duplicate handling, login, token rotation, replay
detection, logout and validation. The profile suite covers profile updates, the interest
catalog, public profiles (no email), avatar upload, avatar replacement, magic-byte
rejection of fake images and the 5 MB limit. The places suite covers the catalogue,
search, every filter, pagination, GeoJSON order, community spot creation, duplicate
detection, photo screening and safe handling of bad input. It refuses to run when
`NODE_ENV=production`.

Run one suite with `npm run smoke:auth`, `npm run smoke:profile` or `npm run smoke:places`.

### Seed the Calicut guide

```powershell
npm run seed:places
```

Upserts 10 real Kozhikode places by slug and never touches community-created places.
Running it again is safe. Seed photos are empty on purpose: the app renders a
category cover until someone adds a real photo.

### Photo screening

Before a community photo is stored, it is checked by a small vision model that runs
locally on the API server. It understands the difference between a place experience and
a private interior:

- **Welcome:** beach, park, street, cafe, restaurant, market, temple or monument, food,
  boats, fish and the catch, birds and wildlife in nature, art, events and scenic views.
- **Rejected:** bedrooms, bathrooms, kitchens and living rooms, screenshots, documents
  and receipts, close-up selfies, and pets inside a home.
- **Category match:** the photo also has to fit the category. A beach photo filed as a
  cafe is rejected with a message naming both, and the app asks you to change the
  category or use a photo of the cafe. Adding a beach photo to a cafe place is rejected
  the same way.

It is a strong first pass, not a perfect moderator: a bird in a cage at home can slip
through, and a very close-up photo of a person at a landmark may be rejected. User
reports and a human review queue are the next layer.

The first upload after a fresh install downloads about 100 MB of model once, then caches
it. `PHOTO_REVIEW_ENABLED=false` skips screening for constrained servers; do not use that
in production without another moderation layer.

## Current API

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | - | `201`, returns the user and a token pair |
| `POST` | `/api/auth/login` | - | Rate limited, generic error message |
| `POST` | `/api/auth/refresh` | - | Rotates the refresh token |
| `POST` | `/api/auth/logout` | - | Revokes the refresh token, `204` |
| `GET` | `/api/auth/me` | Bearer | Owner only, includes email |
| `GET` | `/api/users/interests` | - | The interest catalog used by the profile editor |
| `GET` | `/api/users/:username` | - | Public profile, never includes email |
| `PATCH` | `/api/users/me` | Bearer | Display name, bio (160), up to 10 interests |
| `POST` | `/api/users/me/avatar` | Bearer | Multipart `avatar`, JPEG/PNG/WebP, 5 MB max |
| `GET` | `/api/places/options` | - | Category, budget, environment and mood catalogues |
| `GET` | `/api/places` | - | Search with `q`, `category`, `mood`, `budget`, `environment`, `city`, `page`, `limit` |
| `GET` | `/api/places/:slug` | - | One place with GeoJSON coordinates and its contributor |
| `POST` | `/api/places` | Bearer | Multipart: fields plus 1-4 `photos`; screened before storing |
| `POST` | `/api/places/:slug/photos` | Bearer | Add 1-4 screened photos to an existing place |
| `GET` | `/api/health` | - | Process and dependency status |

## Run the mobile app

```powershell
cd mobile
npm install
Copy-Item .env.example .env
npx expo start
```

Scan the QR code with Expo Go on Android, or the Camera app on iOS. The phone and this
computer must be on the same Wi-Fi.

`mobile/.env` must point at the API through the computer's LAN address, for example
`EXPO_PUBLIC_API_URL=http://192.168.5.81:4000/api`. `npm run dev` in `server/` prints the
addresses to use. Metro inlines `EXPO_PUBLIC_*` values at bundle time, so restart with
`npx expo start -c` after changing that file.

If the phone cannot reach the API while the browser can, allow Node through Windows
Firewall by running this in an administrator PowerShell:

```powershell
New-NetFirewallRule -DisplayName "Offbeat API 4000" -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow
```

### What works in the app today

- System, light and dark themes, switchable in Profile -> Appearance.
- Sign up and sign in against the real API, with inline field errors.
- Sessions kept in the device keychain and refreshed automatically when an access token expires.
- Profile backed by real data: rank, reputation, follower and following counts.
- Profile editing: display name, bio with a live counter, interest chips, and an avatar
  chosen from the photo library. Saved to the API, not just on the device.
- Avatars are validated by magic bytes (not the file extension) and capped at 5 MB.
- Tap your profile photo to open it full screen.
- The app reopens on the tab you were last using, including after a Metro reload.
- Explore is live: search the Calicut guide, filter by category and mood, and open a place
  page with its story, address and an "Open in Maps" link.
- Add a place from the Create tab: photos, category, moods, budget, indoor/outdoor, and a
  location from your GPS or by searching the place name.
- Photos are screened before publishing, so rooms, screenshots, selfies and indoor pets
  are rejected while food, boats, fish, birds and other place experiences are welcome.
- The photo must also match the category. A beach photo filed as a cafe is rejected with
  a clear reason.
- Add photos to any existing place from its page in Explore, including the seeded Calicut
  guide. A duplicate place name offers to open the existing place instead.
- Place pages show every uploaded photo, with a full-screen viewer.
- Discover and Messages are the remaining placeholders.

## Environment variables

All secrets live in `server/.env`, which is git-ignored. `server/.env.example` documents
every variable.

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string, database name at the end |
| `PORT` | No | Defaults to `4000` |
| `JWT_ACCESS_SECRET` | In production | Optional in development; a warning is logged |
| `JWT_REFRESH_SECRET` | In production | Optional in development; a warning is logged |
| `ACCESS_TOKEN_TTL` | No | Defaults to `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | No | Defaults to `30` |
| `CLOUDINARY_*` | For media | Falls back to local disk when empty. The API key needs upload permission. |
| `PHOTO_REVIEW_ENABLED` | No | Defaults to `true`; set `false` to skip local screening |
| `PHOTO_REVIEW_MODEL` | No | Defaults to `Xenova/clip-vit-base-patch32` |
| `PHOTO_REVIEW_BLOCK_THRESHOLD` | No | Defaults to `0.4`; higher is stricter about rooms and selfies |
| `PHOTO_REVIEW_ALLOW_THRESHOLD` | No | Defaults to `0.18`; higher rejects more unclear photos |
| `PHOTO_REVIEW_CATEGORY_THRESHOLD` | No | Defaults to `0.18`; how much of the chosen category must be visible |
| `PHOTO_REVIEW_CATEGORY_CONFLICT_THRESHOLD` | No | Defaults to `0.3`; how strong a conflicting scene must be |
| `CORS_ORIGINS` | No | Comma-separated allowlist; empty allows any origin |

## Phone connectivity

A phone cannot reach `localhost` on your computer, so `mobile/.env` points at your
computer's LAN address:

```
EXPO_PUBLIC_API_URL=http://<your-lan-ip>:4000/api
```

Your server startup log prints the LAN addresses to use.

## API conventions

Success responses are wrapped:

```json
{ "success": true, "data": { }, "meta": { } }
```

Errors always look like this:

```json
{ "success": false, "message": "Human readable message", "code": "machine_code", "fields": { "email": "..." } }
```

`fields` only appears for validation errors, so the client can show inline messages.
Feeds use cursor pagination; simple lists use `page` and `limit`.

## Project structure

```
server/src
|-- config/      environment, database, third-party clients, catalogues
|-- models/      Mongoose schemas and indexes
|-- routes/      URL definitions only
|-- controllers/ request parsing and responses
|-- services/    business rules reused across controllers
|-- middleware/  auth, validation, error handling, rate limiting
|-- validators/  Zod schemas for bodies and query strings
|-- scripts/     idempotent seeds and end-to-end smoke tests
|-- utils/       small shared helpers

mobile
|-- app/         Expo Router routes only
|   |-- (auth)/  sign-in, sign-up
|   |-- (tabs)/  discover, explore, create, messages, profile
|   |-- place/   place detail
|   \-- edit-profile.jsx
|-- src/
    |-- api/         axios client, endpoints, error translation
    |-- auth/        session context and secure token storage
    |-- components/  reusable UI, shared shapes, place cards
    |-- hooks/       react-query hooks and small utilities
    |-- navigation/  last-tab persistence
    |-- theme/       light and dark palettes, type scale, moods
    \-- utils/       validation helpers
```

## Roadmap

- [x] Phase 1, steps 1-2: repository, backend foundation, health check
- [x] Phase 1, steps 3-4: models and authentication
- [x] Phase 1, steps 5-6: Expo shell, design system, auth flow
- [x] Phase 1, step 7: profile editing and avatar upload
- [x] **Phase 1 complete**
- [x] Phase 2, step 1: place model, Calicut seeds, Explore and place pages
- [x] Phase 2, step 2: spot posting, photo screening and duplicate checks
- [ ] Phase 2, step 3: nearby search and the map decision
- [ ] Phase 2, step 4: reports and a human review queue for edge cases
- [ ] Phase 3: social features
- [ ] Phase 4: experiences and reputation
- [ ] Phase 5: collections, notifications, messaging
- [ ] Phase 6: polish and testing

## Design

The UI direction, colour tokens for light/dark themes, type scale and mood palette are
documented in [`docs/design-system.md`](docs/design-system.md). Components must read
colours from the theme; hardcoded hex values are not allowed.
