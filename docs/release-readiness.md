# Release configuration and native validation

The selected **Offbeat Wordmark / option 05 from the second concept set** is configured separately in `mobile/app.json`. `mobile/app.config.js` preserves that branding and adds native integration settings from the environment.

The [Offbeat Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) is linked in `mobile/app.json` as project `67a793a5-29b4-40ce-bba4-c80aa2b4d375`. The [Render API](https://offbeat-api-gqgt.onrender.com/api) hosts the previous backend and is configured in the EAS preview environment; see [render-deployment.md](render-deployment.md). **0.2.0 source and starter data are prepared, but the new API code is not yet deployed and no 0.2.0 APK has been built.** Firebase/Apple push and Apple signing remain separate setup. Native map execution and phone push delivery have not been tested.

## Current published artifact and 0.2.0 rollout

The current download is [offbeat.apk — 0.1.1 map-fix preview](https://github.com/SanuJaison/Offbeat/releases/download/v0.1.1-preview/offbeat.apk). EAS build [`1cb78be7-a3b8-487b-b879-68cadd1ae290`](https://expo.dev/accounts/sanujaison/projects/offbeat/builds/1cb78be7-a3b8-487b-b879-68cadd1ae290) finished successfully on 2 December 2026 at 05:08:09 UTC from commit `3f062a5ccf95a66db0dc606300d89f5d60157294`, with app version 0.1.1 and Android version code 2. The 147,742,350-byte artifact has SHA-256 `8634d8ca563bfc6a0bba6a611e0313d9c90e5694c96a4927d60cfacca53d3f1d`. Static checks verified ZIP integrity, MapLibre inclusion and the hosted API. Version code 2 is recorded by EAS, not independently decoded by the local APK inspector. This is build/artifact evidence, not a phone runtime result.

The 0.2.0 source uses Discover as the home feed of full post cards and Explore as the searchable square photo grid, with a related-post reader after grid selection. It adds refresh mixing with stable pagination, reposts, post-author map pins, independent city search, public profile social details, custom accents and the top-right profile settings menu. The starter batch has been applied to `offbeat_fresh`; it preserves the existing account and uses fictional profiles/activity with licensed synthetic portraits and credited real-place images. See [starter sources](starter-content-sources.md) and the [guarded seeder operation](../README.md#starter-community). Do not rerun a database reset as part of deployment.

Complete these steps in order:

1. Publish the reviewed 0.2.0 source to the deployment branch. Backend review is clear; the following-feed candidate correction passed 48 unit tests, 26 discovery integration checks and 10 candidate-boundary checks. App/package metadata is already 0.2.0.
2. In the existing Render service, use **Manual Deploy → Deploy latest commit**, following the user's preference to perform Render deployment themselves. Keep `MONGODB_DB_NAME=offbeat_fresh` and the existing secrets; seeding is not a build command.
3. Verify `/api/health` reports a connected database, `/api/locations/search?q=Kochi` returns city results, and `/api/spots/map` returns post-backed places. With a consenting test account, check seeded feed pagination/refresh, related stories and repost add/remove. A green health response alone does not establish that the new routes were deployed.
4. Run preview preflight with the production Render `/api` URL, then request `npx eas-cli@latest build --profile preview --platform android` from `mobile/`. Record the new EAS build ID, source commit, app version and incremented Android version code.
5. Inspect the downloaded APK, record its hash and package/version, and publish it under the exact filename **`offbeat.apk`**. Update download links only after the 0.2.0 artifact is available. The 0.1.1 asset remains the current download until then.
6. Install the new APK and execute the native matrix below, especially empty/global maps, author-pin selection, city search, theme/accent persistence and profile-menu back behavior. Record observed results without treating an export or cloud build as device testing.

The final corrected Home/Explore source passed **63 mobile tests**, **11 browser flows at 390 × 844** with no page errors, and fresh **Android/iOS/web exports**. Browser assertions cover the full-post Home layout, its Like action, and Explore's three-column square geometry; current Home/Explore screenshots were visually reviewed. Both native source maps match nine critical current files, and both Hermes bundles contain the hosted Render URL without LAN/fixture URLs. Backend evidence is 48 unit tests, 26 discovery integration checks and 10 following-feed boundary checks, with source review clear. Production deployment and the new cloud build remain pending in this checkpoint. [Verification.md](verification.md) records the exact scope.

## Configuration files

| File | Responsibility |
| --- | --- |
| `mobile/app.json` | Brand assets, app name, scheme and platform identifiers |
| `mobile/app.config.js` | Expo project ID, MapLibre native plugin, notification plugin/channel and optional Firebase file |
| `mobile/eas.json` | Development client, iOS development simulator, internal preview and production profiles |
| `mobile/scripts/release-preflight.cjs` | Local configuration inspection; prints check labels, never environment values |

The profiles select explicit EAS environments. Production uses remotely managed build numbers and increments them when a build is requested. All profiles currently share the app identifiers; installing another profile can replace an existing installation. [EAS profiles](https://docs.expo.dev/build/eas-json/) and [build versions](https://docs.expo.dev/build-reference/app-versions/).

## Maps and attribution

Native development and APK builds use MapLibre React Native with OpenFreeMap's Liberty and Dark styles. OpenFreeMap permits free commercial interactive maps without registration, API keys or per-view/request limits; the public service provides no SLA. Keep the map's linked OpenMapTiles and OpenStreetMap credits accessible. The OpenFreeMap credit is optional, and is retained alongside them. [Provider terms and attribution](https://openfreemap.org/).

MapLibre v11 requires the React Native New Architecture and a native rebuild. Expo Go does not include the module, so Expo Go and web use external Maps links. Verify the integrated map in the new Android/iOS build rather than treating an Expo Go preview as map validation. [MapLibre requirements](https://maplibre.org/maplibre-react-native/docs/setup/getting-started/), [Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/).

The 0.2.0 map keeps a basemap visible for empty results and clamps global result framing to the supported minimum zoom instead of hiding the map. Only authors with visible posts at a place become avatar pins. Typed city lookup uses the bundled GeoNames snapshot and works without community posts, provider credentials or GPS; choosing a city applies its center and radius, while explicit map-area search applies the same bounds to posts and pins. GeoNames credit appears in the city chooser. [Geographic data coverage and license](geographic-data-sources.md) are separate from base-map attribution. Real-place photo licenses/credits are retained in media records and displayed in readers/details; About links the starter source record.

There is no offline tile-download feature in this implementation; saved-story reading copies do not contain map regions. Any future offline map work must follow the provider's separate limits and user-initiated download rules. [OpenFreeMap terms](https://openfreemap.org/tos/).

## External setup still required

1. **Keep the public API configured for each build environment.** Preview already uses `https://offbeat-api-gqgt.onrender.com/api`. Set `EXPO_PUBLIC_API_URL` to the intended deployed API base, including `/api`, for other environments. Configure Atlas access, Cloudinary, production browser origins and server secrets at the host. The API URL is public and bundled into the client; it must contain no credentials. The local LAN value remains appropriate for development.
2. **Keep builds linked to the existing Expo project.** The project UUID is already stored in `mobile/app.json`; an `EAS_PROJECT_ID` environment override is optional and must identify the intended project. Configure server `EXPO_PROJECT_ID` to match when enabling push. Keep private Expo access credentials out of client configuration. Shell/EAS values override local dotenv values. The preflight reads local dotenv files but does not fetch remote variables. [EAS environment configuration](https://docs.expo.dev/eas/environment-variables/usage/).
3. **Validate the free native maps.** The Android preview APK includes the MapLibre integration; iOS still needs a native build. MapLibre and OpenFreeMap require no Google Maps project, billing setup or map API key. Future native builds must retain the MapLibre config plugin. Check attribution, both map themes, place selection and network-failure behavior on the target device.
4. **Configure Android push credentials separately.** Download the Firebase **app configuration** `google-services.json` for the matching Android package. This is for phone push, not map rendering. Point `GOOGLE_SERVICES_JSON` to that file locally or provide it through an EAS file environment variable. Upload the separate private FCM V1 service-account credential to Expo credentials management; never put that private key in the app or substitute it for the app configuration. [FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/).
5. **Configure Apple signing and APNs.** Use the intended bundle identifier, provisioning profile and push credentials for your Apple/Expo project. The notifications plugin uses `offbeat-activity` on Android and does not request background remote processing. Push registration is an explicit user action; adding a plugin does not prove delivery. [Notifications configuration](https://docs.expo.dev/versions/latest/sdk/notifications/).
6. **Enable server push only after provider setup.** Keep provider sending disabled until the server's push configuration and the native build refer to the same real Expo project. Run the provider delivery/receipt workflow with a consenting test account. See `server/.env.example` for the backend switches; provider access credentials belong only on the server.
7. **Set up owned HTTPS links if needed.** `EXPO_PUBLIC_WEB_URL` can identify the owned web origin accepted by the app. It does not configure iOS Associated Domains or Android App Links. Those need a deployed domain, association files and signing identifiers. The `offbeat` custom scheme remains available in native builds; no domain association is fabricated here.

Use ignored environment files or EAS-managed variables. Keep private signing/service credentials outside the repository. Plugin settings are compiled into the native binary; a Metro reload alone does not update them.

## Preflight

Run from `mobile/`:

```powershell
npm run release:check
npm run release:check -- --platform android --push
npm run release:check -- --platform ios --push
npm run release:check -- --profile preview --platform android
npm run release:check -- --profile development
```

Both preview and production checks require a valid public HTTPS API URL, real-project UUID format, the `@maplibre/maplibre-react-native` plugin and `extra.maps.provider: "openfreemap"`. There is no Google Maps key requirement. `--push` additionally requires Android Firebase app configuration and checks its package match; it rejects a service-account private key. No network call is made, so format checks do not establish project ownership, provider access or reachability. Apple credentials require a separate manual check.

Development profiles warn about absent release values so Metro/browser work remains possible. Preview uses production-mode dotenv resolution to match its release bundle, and cannot pass with a LAN-only backend. Requesting a remote native build still requires an actual Expo project and platform signing credentials. A configured but unreadable Firebase file fails rather than silently bundling broken configuration; phone push remains unavailable until its provider setup is complete.

The `eas-build-pre-install` hook runs this check with the build's profile/platform before dependencies and prebuild. Ordinary `npm ci` and `npm start` do not run the release gate. [Build hooks](https://docs.expo.dev/build-reference/npm-hooks/).

With an already configured Expo project, non-secret EAS environment values can be checked using:

```powershell
npx eas-cli@latest env:exec production "npm run release:check"
```

Secret file variables may only exist on the build worker; test their local equivalents when running the local `--push` check. After setup and an explicit decision to build, the prepared profile commands are:

```powershell
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development-simulator --platform ios
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform all
```

These are the prepared build commands, not evidence of completed artifacts or device tests. After changing native dependencies, use a build of the updated source. No auto-submit or store deployment profile is configured.

## Native test matrix — not yet executed

No compatible native runtime or test hardware is available in this workspace. The following checks remain separate from unit tests, browser tests and bundle exports.

| Area | Android development/preview build | iOS development/preview build |
| --- | --- | --- |
| Identity and layout | Logo, launch screen, small/large text, keyboard, safe areas, System theme changes, preset/custom accent persistence and contrast | Same, including keyboard dismissal and home-indicator spacing |
| Authentication | SecureStore restore, rotation, offline start, logout, account deletion and account switching | Same; verify secure storage after app restart |
| Photos | Permission allow/deny, picker cancellation, upload, cached-photo fallback | Same with iOS library permission states |
| Social browsing | Discover full-post feed and inline actions; Explore grid → selected-first related reader; scroll/pagination, fresh mix on refresh, repost/unrepost, follower/following routes, profile-menu close and Android back | Same, including back navigation and sheet dismissal |
| Maps and location | OpenFreeMap Liberty/Dark tiles, empty/global basemap, post-author pins → stories, populated/empty city selection, map-area filters, attribution, failure fallback, directions, approximate/denied location and accurate one-time check-in | Same MapLibre/OpenFreeMap checks, reduced/denied accuracy and one-time check-in |
| Messaging | Foreground/background reconnect, unread boundary, duplicate Send retry, block/revocation | Same, including suspend/resume |
| Push opt-in | Permission allow/deny, Android channel, token registration and explicit disable | Permission allow/deny, APNs registration and explicit disable |
| Push delivery | Foreground, background and closed-app notification; tap to correct route; sign-in recovery; logout cancels queued work (already handed-off alerts may still arrive) | Same with a correctly signed APNs-capable build |
| Offline copies | Cold offline start, cached cards/images, no write actions, reconnect pruning, logout cleanup | Same |
| Release artifact | Signed APK preview/AAB production; correct environment and signing certificate | Correct bundle ID, provisioning and distribution build |

Use a native development build rather than Expo Go for remote push. Current Expo documentation supports a physical Android/iOS device, an Android emulator with Google Play services, or an eligible iOS simulator (Xcode 14+, macOS 13+, iOS 16+). These requirements do not mean such a runtime was available or tested here. [Push setup and supported runtimes](https://docs.expo.dev/push-notifications/push-notifications-setup/).

Record actual device model/runtime, OS version, build profile and observed results in [verification.md](verification.md) after testing. An accepted provider ticket alone is not evidence that a notification appeared on the device.
