# Offbeat

Discover places. Share experiences. Find your somewhere.

Offbeat is a React Native social discovery app built around real places and stories about them, backed by MongoDB Atlas and Cloudinary. Discover is the home feed of full post cards; Explore is the searchable photo grid with a map view. The 0.2.0 source adds related-story reading, post-backed map avatars, reposts, custom accents and a profile settings menu. The preview database includes an intentionally fictional starter community with licensed synthetic portraits and credited photographs of real places. These starter profiles and interactions are not real visitors or evidence of visits.

The [product specification](docs/product-specification.md) and [build brief](docs/build-brief.md) describe the product and development approach. [Verification notes](docs/verification.md) record completed checks and remaining device validation.

## Implemented

| Area | Available behavior |
| --- | --- |
| Foundation | Registration, login, session restoration, editable profiles, avatars, interests, Black / White / System appearance, accent presets and custom colors |
| Places | Canonical spots, photo uploads, owner editing, place filters, explicit city search, optional nearby search, native maps with actual post-author avatars, directions and place details |
| Stories | Discover home feed with full post cards; Explore photo grid and selected-post-first related reader; Following / For You / Trending sources, fresh mixes on refresh, stable cursor pages, reposts, experiences, optional ratings, reactions, saved posts, comments and replies |
| Community | Profiles with posts/reposts, follower/following counts, contribution reputation, titles and badges; follows, blocks, reports and public/private collections |
| Visits | Private visit journal, optional foreground location confirmation, linked experiences, contribution reputation, ranks and badges |
| Conversations | One-to-one text messages, shared post/place cards, unread markers, authenticated Socket.IO updates, notification preferences and opt-in phone alerts in configured native builds |
| Account and offline | Top-right profile menu for settings and About, password-confirmed account deletion and a bounded, read-only saved-content cache |

System appearance follows the device live. Theme and accent choices persist independently of sign-in; custom colors are adapted for readable controls in Black and White. The selected **option 05 from the second logo set** is installed: a custom double-f mark and wordmark with an orange dot. [Identity assets](mobile/assets/offbeat-logo.README.md) document the source and theme treatment. Bundled editorial photographs have separate [brand-image sources](mobile/assets/README.md). Starter community imagery has its own [source and license record](docs/starter-content-sources.md), linked from About; full posts and place photos display their supplied photo credits.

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

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to `http://<your-current-lan-ip>:4000/api` for a phone on the same network. A phone's `localhost` refers to the phone itself. Restart Metro with `npx expo start --clear` after environment changes, and allow the API port through the local firewall when needed. The local browser preview adapts a local API hostname to its own hostname while preserving the configured port and path; the default port is 4000. An explicitly configured remote API remains unchanged.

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

A **Spot** represents one physical place; a **Post** represents a person's story about it. Creating a place also creates its introductory post atomically. Feed ranking uses stored interests, relationships and activity. Location confirmation is optional: sharing an experience never requires GPS. Check-ins use one explicit foreground fix; private visit history does not retain the raw verification coordinates. Ratings and useful community feedback remain separate from location evidence; likes and follower counts do not determine contribution reputation.

Typed city search uses a bundled GeoNames snapshot, independently of community posts. It can center an empty area without asking for device location or a geocoding key. Results are city centers, not address-level geocoding; place and neighbourhood text search remains separate. See [geographic coverage and attribution](docs/geographic-data-sources.md). Map avatars require a visible post at that location; selecting one opens its associated story. Empty maps and widely separated global results retain a pannable basemap.

REST endpoints live under `/api`. Successful JSON responses use `{ "success": true, "data": ... }`; errors include a message, code and optional field details. Messages are sent through explicit REST actions with idempotency keys. Socket.IO delivers authorized updates; reconnecting does not send messages automatically.

## Starter community

The completed batch `offbeat-community-2026-12-v1` contains **150 fictional profiles** (108 based in India, 42 elsewhere), **77 real places** (58 India, 19 international), **601 posts**, 3,261 follows, 27,579 interactions and 2,403 comments/replies. Contribution records follow the app's reputation policy; 6,436 reputation events were recorded. The batch uploaded 601 owned post-photo assets and 150 synthetic avatars. It preserved the existing user and created **no confirmed visits or external messages**. Starter accounts cannot sign in: they carry `seedBatch` and have no retained password.

Source manifests and the successful run receipt are retained locally under ignored `artifacts/starter/`; keep them for provenance and any scoped retry. The [source document](docs/starter-content-sources.md) explains preparation, licenses and credits. The seeder requires those prepared manifests/assets and refuses any database other than `offbeat_fresh`. From the repository root, with the existing server environment configured:

```powershell
# Validate the prepared plan without connecting to the database.
node server/scripts/seed-community.mjs --plan-only

# Read-only database/ledger preflight; no remote writes.
node server/scripts/seed-community.mjs

# Apply only the reviewed prepared batch, if its ledger is absent.
node server/scripts/seed-community.mjs --apply
```

The batch is already applied. Its database ledger makes repeat runs return `alreadyApplied` without duplicating records. Do not delete the ledger, change the batch ID to force a repeat, discard `seed-result.json`, or reset/drop databases. Conflicting or partial records require a scoped review; the script does not clear unrelated data. This is an operator task, not a server startup or Render deployment step.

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

Mobile checks cover transport/session races, saved-cache isolation, themes and custom accents, actual Discover/Explore/reader/profile-menu interactions, post-backed map markers, empty/global map geometry and stable refresh pagination. The final corrected Home/Explore implementation passed **63 mobile tests**, **11 browser flows at 390 × 844** with no page errors, and **Android/iOS/web exports**. Both native bundles were checked against current source and the hosted API URL. See the verification record for scope and pending native checks.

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

The [Offbeat Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) is created and linked in `mobile/app.json`. The **0.2.0 API is live** at [offbeat-api-gqgt.onrender.com/api](https://offbeat-api-gqgt.onrender.com/api), and the EAS preview environment points to it. The user manually deployed the feature source, then enabled automatic deploys; the Blueprint now deploys on commits. Public verification passed 13 checks across 27 GET/HEAD requests, covering city search, feeds, related stories, profiles/reposts, map-author references and reachable credited media. See the [Render deployment guide](docs/render-deployment.md) for configuration and Free service limitations.

Download the published **0.2.0 Android preview: [offbeat.apk](https://github.com/SanuJaison/Offbeat/releases/download/v0.2.0-preview/offbeat.apk)**. [EAS build `0ac79eac-c929-47d4-bae0-a50e74ebb67a`](https://expo.dev/accounts/sanujaison/projects/offbeat/builds/0ac79eac-c929-47d4-bae0-a50e74ebb67a) finished successfully on 2 December 2026 at 06:23:22 UTC, with Android version code 3 recorded by EAS. The 147,773,254-byte APK has SHA-256 `69d1860be726fbb74f698c2e8e4b588fbae4c55ebcd6b7f1193a04fa5afc8167`. Twenty static artifact/EAS metadata checks passed, including ZIP integrity, app configuration, MapLibre libraries and the hosted API. Native manifest/signature decoding and physical-device execution were not performed. The earlier 0.1.1 map fix is historical.

No Google Maps key is required. Expo Go keeps an external Maps fallback because it does not contain MapLibre's native module. Phone runtime checks remain pending. See [release readiness](docs/release-readiness.md) for the release sequence, build profiles and remaining Apple signing/push setup.

## Remaining release work

- **Native runtime validation:** this Windows workspace has no Android SDK/emulator, connected device or iOS runtime. Browser interaction and successful native exports do not establish on-device behavior. Test permissions, maps, keyboard, safe areas, text scaling, SecureStore and live appearance changes on Android and iOS. iOS simulator testing requires macOS/Xcode.
- **Native maps:** verify tile loading, themes, markers, attribution and location behavior in the new MapLibre build. OpenFreeMap's public service has no SLA; external directions remain available if maps cannot load.
- **Remote push delivery validation:** per-device opt-in, session-bound registration, a durable delivery/receipt queue and authorized tap navigation are implemented. The Expo project is linked; provider sending remains disabled until FCM/APNs credentials and a native build containing the provider configuration are available. The current Android preview has no Firebase configuration. No real push delivery has been tested. Lock-screen text is generic; already handed-off provider notifications cannot be recalled.
- **Operations:** validate production origins/provider settings and monitor media-cleanup failures. Reports are stored for review, but a dedicated administrative moderation dashboard is not included.

Release preflight checks the public HTTPS API and linked Expo project configuration. Maps do not require a paid provider or API key. Firebase/FCM and APNs credentials are separate requirements for optional phone push.

Group chat, AI recommendations, live streaming and paid subscriptions remain outside this initial implementation. The [design system](docs/design-system.md) documents the interface direction.
