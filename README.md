# Offbeat

Discover places. Share experiences. Find your somewhere.

Offbeat is a place-focused social discovery app for Android and iOS. People share real
places and real experiences, and the app keeps one canonical record per physical place so
the same cafe doesn't become ten different spots.

This repository contains two apps:

| Folder | What it is | Stack |
| --- | --- | --- |
| `server/` | REST API | Node.js, Express, MongoDB, Mongoose, JWT |
| `mobile/` | Mobile app (added in Phase 1, step 5) | Expo, Expo Router, React Native |

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- Expo Go on a physical phone (same Wi-Fi as this computer) for testing the mobile app
- A Cloudinary account for production media; development falls back to local disk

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

### Verify authentication

```powershell
npm run smoke
```

Runs 26 end-to-end checks against the configured database (registration, duplicate handling,
login, token rotation, replay detection, logout, validation) and deletes the test account
afterwards. It refuses to run when `NODE_ENV=production`.

## Current API

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | - | `201`, returns the user and a token pair |
| `POST` | `/api/auth/login` | - | Rate limited, generic error message |
| `POST` | `/api/auth/refresh` | - | Rotates the refresh token |
| `POST` | `/api/auth/logout` | - | Revokes the refresh token, `204` |
| `GET` | `/api/auth/me` | Bearer | Owner only, includes email |
| `GET` | `/api/health` | - | Process and dependency status |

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
| `CLOUDINARY_*` | For media | Falls back to local disk when empty |
| `CORS_ORIGINS` | No | Comma-separated allowlist; empty allows any origin |

## Phone connectivity

A phone cannot reach `localhost` on your computer. Once the mobile app exists, set its
`.env` to your computer's LAN address:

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
├─ config/      environment, database, third-party clients
├─ models/      Mongoose schemas and indexes
├─ routes/      URL definitions only
├─ controllers/ request parsing and responses
├─ services/    business rules reused across controllers
├─ middleware/  auth, validation, error handling, rate limiting
└─ utils/       small shared helpers
```

## Roadmap

- [x] Phase 1, steps 1-2: repository, backend foundation, health check
- [x] Phase 1, steps 3-4: models and authentication
- [ ] Phase 1, steps 5-7: mobile shell, design system, profiles
- [ ] Phase 2: place discovery
- [ ] Phase 3: social features
- [ ] Phase 4: experiences and reputation
- [ ] Phase 5: collections, notifications, messaging
- [ ] Phase 6: polish and testing

## Design

The UI direction, colour tokens for light/dark themes, type scale and mood palette are
documented in [`docs/design-system.md`](docs/design-system.md). Components must read
colours from the theme; hardcoded hex values are not allowed.
