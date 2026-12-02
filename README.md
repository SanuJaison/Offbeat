# Offbeat

Discover places. Share experiences. Find your somewhere.

Offbeat is a React Native social discovery app built around real places and the people experiencing them. The fresh implementation now includes the core work from development phases 1–6, backed by MongoDB Atlas and Cloudinary. It uses actual community records, with empty states when no content exists.

The [product specification](docs/product-specification.md) and [build brief](docs/build-brief.md) describe the product and development approach. [Verification notes](docs/verification.md) record completed checks and remaining device validation.

## Implemented

| Area | Available behavior |
| --- | --- |
| Foundation | Registration, login, session restoration, editable profiles, avatars, interests, Black / White / System appearance |
| Places | Canonical spots, photo uploads, owner editing, search and filters, optional nearby search, native maps, directions and place details |
| Stories | Following / For You / Trending feeds, experiences and recommendations, optional experience ratings, linked discoveries, reactions, saved posts, comments and replies |
| Community | Public profiles, follows, blocks, reports, public/private collections of places and posts |
| Visits | Private visit journal, optional foreground location confirmation, linked experiences, contribution reputation, ranks and badges |
| Conversations | One-to-one text messages, shared post/place cards, unread markers, authenticated Socket.IO updates, notification preferences and opt-in phone alerts in configured native builds |
| Account and offline | Password-confirmed account deletion and a bounded, read-only saved-content cache |

System appearance follows the device live. Theme choices persist independently of sign-in. The selected **option 05 from the second logo set** is installed: a custom double-f mark and wordmark with an orange dot. [Identity assets](mobile/assets/offbeat-logo.README.md) document the source and theme treatment. Bundled photographs are editorial brand imagery, with [sources](mobile/assets/README.md); they are not fictitious community posts.

## Run locally

Use Node.js **22.13+ in the 22.x line**, or another version supported by the installed React Native package. You need a reachable MongoDB Atlas deployment and Cloudinary credentials. Atlas must allow the development computer's connection; the API uses database transactions.

Keep existing `.env` files. For a new checkout, copy `server/.env.example` and `mobile/.env.example` to `.env` in their respective folders and fill in the values.

Start the API from the repository root:

```powershell
cd server
npm ci
npm run dev
```

Start Expo in a second terminal:

```powershell
cd mobile
npm ci
npm start
```

Press `w` in the Expo terminal for the browser preview, or use `npm run web`. A compatible Expo Go client or development build can open the app on a physical phone.

`npm start` explicitly targets Expo Go. Use `npm run start:dev` for an installed development client. Remote phone alerts are unavailable in Expo Go; ordinary in-app notifications remain available.

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to `http://<your-current-lan-ip>:4000/api` for a phone on the same network. A phone's `localhost` refers to the phone itself. Restart Metro with `npx expo start --clear` after environment changes, and allow the API port through the local firewall when needed. The local browser preview uses its own hostname on port 4000; an explicitly configured remote API remains unchanged.

The [saved QR image](artifacts/offbeat-expo-qr.png) reflects the address used when generated. Use Metro's current QR code after network or port changes.

Check API readiness:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

## Configuration and architecture

```text
mobile/app/              Expo Router screens and layouts
mobile/src/components/   Shared UI and feature components
mobile/src/lib/          API transport, domain clients and saved-content cache
mobile/src/session/      Session persistence and authenticated realtime lifecycle
server/src/routes/       Feature endpoints
server/src/services/     Business rules, transactions and provider integrations
server/src/models/       MongoDB documents and indexes
server/src/validators/   Request validation
server/tests/            Unit checks
server/scripts/          Live integration checks and media cleanup
docs/                    Product, design and verification records
```

The client uses JavaScript, Expo 58, Expo Router, React Native StyleSheet and Inter. The API uses Express, Mongoose, JWT, bcrypt and Socket.IO. Uploaded images are stored in Cloudinary; API secrets stay server-side. Native development/APK builds use MapLibre with OpenFreeMap's Liberty and Dark maps. Expo Go and web provide external map links. [OpenFreeMap](https://openfreemap.org/) permits free commercial map use without an account or API key; required map attribution remains visible. No offline map-download feature is included.

The preserved Atlas connection uses **`MONGODB_DB_NAME=offbeat_fresh`** for the rebuilt app. The original database is not dropped or migrated. Set distinct access and refresh secrets of at least 32 characters, configure Cloudinary, and specify trusted browser origins with `CORS_ORIGINS` before deployment. See [server/.env.example](server/.env.example).

A **Spot** represents one physical place; a **Post** represents a person's story about it. Creating a place also creates its introductory post atomically. Feed ranking uses real interests, relationships and activity. Location confirmation is optional: sharing an experience never requires GPS. Check-ins use one explicit foreground fix; private visit history does not retain the raw verification coordinates. Ratings and useful community feedback remain separate from location evidence; likes and follower counts do not determine contribution reputation.

REST endpoints live under `/api`. Successful JSON responses use `{ "success": true, "data": ... }`; errors include a message, code and optional field details. Messages are sent through explicit REST actions with idempotency keys. Socket.IO delivers authorized updates; reconnecting does not send messages automatically.

## Sessions, offline content and deletion

Access JWTs are bound to active server sessions. Refresh tokens rotate, and logout revokes the session, including the refresh/logout overlap case. Private endpoints check ownership or membership. Blocking is enforced on message access and sending. Native tokens use SecureStore; browser tokens use tab-scoped session storage.

Saved reading copies use device storage, are scoped to the authenticated account and contain at most **100 public post snapshots**. They exclude tokens, messages and private visit evidence. Photos are cached on a best-effort basis. The reader works from the offline sign-in fallback without unlocking protected routes. Online refresh reconciles removed content; unsaving removes the local bookmark; sign-out clears the account's reading copy. Offline copies may reflect older community content until refreshed.

Account deletion requires the current password and an explicit confirmation. It removes the profile, credentials, own stories/photos, private visits, saves, collections and notifications, and revokes all sessions. Canonical place details remain without owner attribution so other people's experiences survive. Comments on other explorers' posts become anonymous deleted placeholders; comments attached to the deleted account's own posts are removed with those posts. Sent messages become “Message removed” placeholders, while other people's messages remain.

Photos disappear from online content immediately. Provider cleanup runs through a persistent retry queue. After resolving a provider failure, operators can process pending jobs or retry exhausted jobs from `server/`:

```powershell
npm run cleanup:media
npm run cleanup:media -- --retry-failed
```

## Checks

From `mobile/`:

```powershell
npm test
npm run check:export
npx expo install --check
npx expo-doctor
```

Mobile unit checks cover refresh concurrency, stale-session responses, credential errors, theme persistence, calendar dates and saved-cache isolation. Export checks Android, iOS and web bundles.

From `server/`:

```powershell
npm test
npm run smoke
npm run smoke:spots
npm run smoke:posts
npm run smoke:privacy
npm run smoke:visits
npm run smoke:community
npm run smoke:account
npm run smoke:lifecycle
npm run smoke:push
npm run push:status
```

Live suites start temporary local APIs against the configured services. They exercise authorization, media, social interactions, check-ins, reputation, messaging, sockets and account lifecycle races. The push suite uses a fake provider and prohibits external delivery requests. Suites create disposable records/assets and clean those exact fixtures. They require development mode and `offbeat_fresh` or `offbeat_test`; they are not database-reset commands. Run them sequentially. `push:status` is a read-only queue inspection. Current results are in [verification.md](docs/verification.md).

## Hosting and APK

The [Offbeat Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) is created and linked in `mobile/app.json`. The API is deployed at [offbeat-api-gqgt.onrender.com/api](https://offbeat-api-gqgt.onrender.com/api), and the EAS preview environment points to it. See the [Render deployment guide](docs/render-deployment.md) for configuration and Free service limitations.

The EAS `preview` build with integrated OpenFreeMap maps completed successfully: [download the Android APK](https://expo.dev/artifacts/eas/XalHbualhMmARGV0VtgiokDBa8Wiz4TpaPXuPLI8N1A.apk) or open its [Expo build page](https://expo.dev/accounts/sanujaison/projects/offbeat/builds/faa23a64-7ff1-4349-a061-50a07341a2ad). No Google Maps key is required. Expo Go keeps an external Maps fallback because it does not contain MapLibre's native module. Phone runtime checks remain pending. See [release readiness](docs/release-readiness.md) for preflight commands, build profiles and remaining Apple signing/push setup.

## Remaining release work

- **Native runtime validation:** this Windows workspace has no Android SDK/emulator, connected device or iOS runtime. Browser interaction and successful native exports do not establish on-device behavior. Test permissions, maps, keyboard, safe areas, text scaling, SecureStore and live appearance changes on Android and iOS. iOS simulator testing requires macOS/Xcode.
- **Native maps:** verify tile loading, themes, markers, attribution and location behavior in the new MapLibre build. OpenFreeMap's public service has no SLA; external directions remain available if maps cannot load.
- **Remote push delivery validation:** per-device opt-in, session-bound registration, a durable delivery/receipt queue and authorized tap navigation are implemented. The Expo project is linked; provider sending remains disabled until FCM/APNs credentials and a native build containing the provider configuration are available. The current Android preview has no Firebase configuration. No real push delivery has been tested. Lock-screen text is generic; already handed-off provider notifications cannot be recalled.
- **Operations:** validate production origins/provider settings and monitor media-cleanup failures. Reports are stored for review, but a dedicated administrative moderation dashboard is not included.

Release preflight checks the public HTTPS API and linked Expo project configuration. Maps do not require a paid provider or API key. Firebase/FCM and APNs credentials are separate requirements for optional phone push.

Group chat, AI recommendations, live streaming and paid subscriptions remain outside this initial implementation. The [design system](docs/design-system.md) documents the interface direction.
