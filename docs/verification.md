# Verification record

Recorded on 1–2 December 2026. Results are recorded by development phase; browser and bundle checks are not physical-device certification.

This is a chronological record. Earlier references to the original logo, remote push as future work, and the `192.168.5.91` LAN address describe those earlier checkpoints. The latest continuation section supersedes them. The foundation results also predate the Black, White and System appearance update.

## Backend unit checks

`cd server` followed by `npm test`: **5 passed**.

Covered bcrypt's UTF-8 byte limit, registration field restrictions, profile ownership and reputation restrictions, public-profile privacy, and supported image signatures.

## Atlas and Cloudinary integration

`cd server` followed by `npm run smoke`: **31 passed** against the configured services.

Covered registration, duplicate accounts, login, protected and public profiles, persisted profile changes, invalid input, concurrent refresh and replay, actual Cloudinary upload and replacement, logout, and deleted-account authorization. The suite created a uniquely named account and media, then cleaned up those exact records and assets. It did not drop the database or delete legacy content.

## Mobile transport checks

`cd mobile` followed by `npm test`: **5 passed**.

Covered shared refresh for concurrent requests, late expired responses, logout during an in-flight request or refresh, and preservation of useful validation and network error details.

## Platform bundles

The final Expo export for Android, iOS and web passed after UI and asset-import changes. The repeatable command is `npm run check:export` in `mobile/`. Native bundles are approximately 2.6 MB each; only the required Inter weights and Feather icon set are imported.

## Browser interaction

Verified through the running browser UI against the actual API:

- Empty-form field validation and registration.
- Session restoration after reload.
- Interest selection and saving, including the direct-link back-navigation fallback.
- Profile name and biography editing.
- Image selection and a real Cloudinary avatar upload.
- All five tabs and category/mood preview controls.
- Sign-out, sign-in, and persistence of the updated name, biography, interests and avatar.

Visually inspected welcome, Discover, profile, Explore, Create and Messages at 390 px and/or 320 px browser widths. No application errors were logged during these flows; a development-server disconnect warning occurred during the intentional Expo restart. These are responsive browser checks, not native device tests.

The disposable browser-test account and its Cloudinary avatar were removed after final sign-out; no other accounts were changed. The LAN Expo URL was checked for a valid Android Expo Go manifest, and the API health endpoint reported a connected database.

## Device checks still required

- Run on a physical Android phone and a physical iPhone or iOS simulator.
- Check native SecureStore session restoration, photo-library permission denial and cancellation, and image selection/upload.
- Check the native keyboard, safe areas, narrow-screen layout, system text scaling and accessibility labels.
- Check offline recovery and reconnection on a device.

## Phase 2 — place discovery

- 9 backend unit checks and 34 live Atlas/Cloudinary checks passed when this phase was completed.
- Covered canonical-place duplicate detection (including concurrent creation), photo ownership, filters, nearby radius, pagination, ownership authorization, partial-update preservation, and soft deletion.
- Android, iOS and web exports passed (`artifacts/phase2-export.log`).
- Browser verification at 390 px created a uniquely named disposable spot using a real Cloudinary upload, manual test coordinates, a category, mood and amenities. Its detail page and search result rendered correctly.
- Maps and foreground GPS are implemented for native devices; the browser deliberately provides map links. Native map tiles and physical GPS behavior have not been tested here.

## Phase 3 — social content

- 53 live social integration checks passed, followed by 31 authentication/profile and 34 place regression checks.
- 11 additional live privacy/ownership checks passed after review: public profiles/search/follow lists omit saved counts; owners can remove their own comments despite blocking or a removed parent post.
- Covered automatic spot introductions, distinct Post and Spot records, owned media, linked experiences, idempotent reactions and follows, private saved feeds, threaded comments and tombstones, snapshot pagination, hiding, reporting, and blocking.
- All three platform exports passed (`artifacts/phase3-export.log`).
- Browser checks verified a real feed, like/save state, post details, comment and reply creation, updated comment counts, own-profile counts and Saved content, explorer search and following another disposable account.
- A People-screen empty-string rendering error was caught and fixed, then the explorer/follow flow passed after reload.
- Review also fixed stale feed cursors, late Saved-tab callbacks, late profile-refresh responses overwriting edits, and duplicate edit/detail navigation.
- The two uniquely named UI fixture accounts and their content are reserved for later-phase integration checks, then must be cleaned up by their exact identifiers. No real user account is part of those checks.

## Phase 4 — visits and contribution reputation

- 41 live Atlas/Cloudinary checks and 16 unit checks passed. The underlying Node test runner exited successfully.
- Covered optional unverified visits, fresh/near/far/stale/inaccurate location evidence, evidence ownership and date matching, private history and ledger, scoring limits, reversals, ranks and badge rules.
- Review closed deletion/recreation point farming, moving a place after confirmed visits, and leaking precise check-in timestamps through public post dates. Public stories retain calendar dates; exact reading coordinates are not stored in visit records.
- Browser checks recorded an unverified visit, uploaded a real photo experience, verified original-post attribution, checked its 5+2-point ledger entries and private history. Browser logs had no errors or warnings during this flow.
- Android, iOS and web export passed (`artifacts/phase4-export.log`). Physical GPS permission/accuracy and native maps still require device testing.

## Earlier branding and loading checkpoint

The current original mark and app icon were generated using imagegen and copied into `mobile/assets/`. The themed loading screen uses native-driver transforms, honors reduced motion, and avoids artificial percentage or timed startup delays. JavaScript loading can render with a system font before Inter is ready. Ten additional logo concepts are saved in `artifacts/logo-options/`; the user asked to keep the current logo and review those options in the final response.

## Appearance automated checks

`npm test` in `mobile/`: **9 passed**, comprising 5 transport checks and 4 appearance checks. The appearance tests cover preference resolution and defaults, corrupt stored values, write ordering and persistence failures.

The Android, iOS and web export passed with exit code 0 after the theme update.

## Appearance browser checks

Verified at a 390 × 844 browser viewport:

- Black and White render the intended canvases and switch immediately. Screenshots were visually inspected for each mode.
- Each explicit selection persists after a browser reload.
- System matches the browser's current dark appearance preference. A live operating-system light-to-dark transition has not yet been exercised.
- The welcome-screen Appearance entry, back navigation and dark sign-in inputs render correctly.
- No console errors or warnings occurred during these checks.

All tab and profile theme usage was reviewed in source. This does not establish visual coverage of every screen in both palettes. No disposable account was created and no existing user account was changed during the appearance checks.

## Appearance native checks still required

- Switch the phone's appearance while System is selected and confirm a live update; explicit Black and White choices should stay unchanged.
- Confirm preference persistence through native SecureStore after restart and across sign-in or sign-out.
- Check native status-bar contrast, keyboard appearance, navigation transitions, loading, offline and error states.
- Verify Appearance controls and their accessible selected state on a physical device or simulator.

These native checks have not been run. Browser persistence checks use local storage and do not validate SecureStore behavior.

The QR image at `artifacts/offbeat-expo-qr.png` refers to the LAN address and Expo port used for the current development session. Regenerate or use Metro's current QR after network changes. Exported native bundles alone do not establish native runtime behavior.

## Phase 5 — collections, messaging and recommendations

- 52 live community/Socket.IO checks, 31 authentication regressions and 23 server unit checks passed at phase completion. A separate 12-check live feed verification passed for search, escaped search text, filtered pagination, nearby distance, mood/category filters, related-experience counts and place aggregates.
- Covered collection ownership and public visibility, filtered/pruned items, direct-message membership, blocks, idempotent sends, ordered history/read markers, notification preferences, reconnects and expired/revoked socket sessions.
- Review fixed refresh/logout overlap, notification exposure through blocked actors, deleted collection items consuming capacity, and retried old messages bumping inbox order.
- Browser checks created and edited a collection, opened its public preview as a guest, shared a real post through a reviewed message attachment, received and replied from a second disposable account, and observed the reply without reloading. Notification preferences persisted after reload.
- Android, iOS and web export passed into `artifacts/phase5-export/`. Phase 5 browser screenshots were inspected in the actual browser viewport; an attempted 390 px override was not applied by the host, so these checks are not recorded as 390 px coverage.

## Phase 6 — offline reading, account lifecycle and polish

- Final mobile unit checks: **18 passed** (8 transport/session, 4 appearance, 4 saved-cache, 2 calendar-date checks). Saved-cache checks cover account isolation, bounded public snapshots, stale network writes and clearing during writes. Calendar dates remain stable across UTC+14, UTC−11 and India.
- Final server unit checks: **25 passed**. Live checks: **27 account deletion**, **6 lifecycle/race**, **52 community/Socket.IO** and **31 authentication** passed after the final account safeguards.
- Account checks cover current-password reauthentication, active/expired mutation leases, transaction rollback and retry, concurrent refresh/deletion, complete session revocation, retained peer content, anonymous placeholders, repaired counters/reputation and bounded Cloudinary cleanup retries. A notification/deletion race did not recreate deleted-account notifications.
- Read-only review found no additional late-write or cross-account cache issue. Session generations, owner matching, cache epochs/revisions and serialized storage operations protect the reviewed cases.
- Browser verification loaded a saved story online, stopped only the local API, reloaded the browser, opened the cached story from the offline recovery screen, and reconnected after the API restart. Protected app navigation remained gated while offline. This tests API unavailability while Metro still serves the browser shell; it does not certify native cold starts in airplane mode.
- Browser checks reviewed account-deletion consequences and disabled confirmation controls, cancelled the flow, then edited a disposable experience to 4/5 and verified its persisted author rating separately from visit evidence. Both disposable browser accounts were signed out afterward.
- Explore uses a virtualized list; pagination and route changes discard stale responses. Recovery and not-found screens use the active theme.
- Expo Doctor: **20/20 passed**. Expo dependency validation passed. Mobile and server dependency audits reported **0 vulnerabilities** at verification time.
- Final Android, iOS and web exports were generated successfully in `artifacts/phase6-export/`; the log records completion in `artifacts/phase6-export.log`. Android/iOS Hermes bundles and web output were verified. The tool retained its process handle after the exporter ended, so no captured final exit code is claimed for this invocation.
- A scoped `@expo/fingerprint` override updates its `minimatch` dependency to 11.0.9. Before applying it, 1,107 default/custom path comparisons, actual file/directory handling and the full app fingerprint matched the prior version. The relevant Expo code uses optimization level 1; the reported advisory concerned level 2 or higher. This cleanup avoids a global override or SDK downgrade.

## Phase 6 fixture cleanup and preview checkpoint

The one-off fixture cleanup (now archived locally as `artifacts/cleanup-ui-fixtures.mjs`) completed with exit code 0. It pinned both disposable account IDs and their owned content, verified the 4/5 experience rating, deleted the accounts through the API, and removed only the retained synthetic canonical place, name lock and conversation placeholders. Both owned Cloudinary assets were removed. All fixture residue counts and pending fixture media jobs were **0**. The existing non-fixture account was preserved.

The API remained running and its LAN health endpoint reported a connected database. Expo was restarted with a clean cache; the Android Expo Go manifest reports `192.168.5.91:8081`. A fresh browser reload rendered the complete welcome screen with no console errors. The QR in `artifacts/offbeat-expo-qr.png` remains current for this network session.

## Phase 6 runtime limitations at that checkpoint

There is no Android SDK/emulator or connected test device available in this Windows workspace, and no iOS runtime. Native permission prompts, maps/GPS, SecureStore, image caching, keyboard/safe areas, live OS appearance changes and accessibility still need physical-device or simulator validation. The user's Expo Go preview is not a substitute for a documented device matrix.

In-app notifications and authorized realtime events are implemented. Remote Expo push delivery and background notification handling remain future integration work from the build brief. Standalone Android maps require a configured provider key. No production deployment or administrative moderation dashboard is claimed.

## 1 December continuation — logo 05, push and release readiness

This continuation uses **Offbeat Wordmark, option 05 from the second concept gallery**, with the joined double-f detail and orange dot. The earlier original-logo decision and future-push statement above no longer describe the current implementation. Remote push registration, delivery/receipt processing and guarded notification navigation are now implemented; provider delivery to a phone has not been tested.

### Browser checks

- The selected wordmark was visually checked in Black and White. White persisted after reload; the preference was restored to System afterward.
- A shared post URL opened while signed out survived sign-in and resumed at the intended post.
- Navigating between posts cleared the previous post's open menu and deletion confirmation.
- Notification settings displayed the honest web phone-notification availability message and all nine activity preferences.
- The continuation post/settings checks used the host's actual **1280 × 720** browser viewport; they are not 390 px mobile viewport coverage.
- A `boundedInitialResponse` reference error occurred during intermediate hot reloads while navigation code was being edited. After restarting Metro with a cleared cache, a fresh browser tab rendered the complete welcome screen and selected white wordmark/orange dot on Black with **0 console errors or warnings**. An initial navigation timeout during web compilation resolved; the old test tab was closed.

### Mobile checks

- `npm test`: **27/27 passed**, exit code 0 — 8 transport/session, 4 appearance, 4 saved-cache, 2 calendar-date, 4 navigation and 5 push-registration/session/timeout checks.
- All **79** app/source modules parsed. Navigation checks cover permitted internal destinations and startup intent precedence; push tests exercise permission/session changes and bounded asynchronous registration.
- Expo dependency validation passed online. Expo Doctor reported **20/20**, exit code 0, with a warning that bundled native module versions could not be fetched in that run.
- The dependency installation reported 0 audit findings. Three subsequent standalone audit attempts failed because of registry connection resets or the retired fallback endpoint; a fresh standalone audit result is unavailable. Dependencies were not changed after installation.
- The final Android/iOS/web export completed in `artifacts/release-ready-final/`, with log `artifacts/release-ready-final.log`: web 1,059 modules, Android 1,403 and iOS 1,407. Hermes bundles, web index and metadata were verified; only the selected logo 05 assets were bundled. The host retained the process handle after exporter completion, so no captured final exit code is claimed.

### Backend and cleanup checks

- Push smoke completed **44 checks** against the final push implementation using a fake Expo transport: **0 external HTTP attempts**. These include final transactional authorization before provider handoff, revocation/device-transfer races and a fresh clock for each claim, handoff and retry. Once an authorized external handoff has begun, a provider alert cannot be recalled.
- The final full server unit run reported **27 tests, 27 passed, 0 failed** in `artifacts/backend-unit-final.log` (6,274 ms). The wrapper retained its process handle, so no captured exit code is claimed. The **2 push unit checks** also passed separately in `artifacts/push-unit-final.log`. Other core live suites were not repeated in this continuation; the phase records above describe those earlier runs.
- Push smoke output was not redirected to a raw log. `artifacts/push-verification.json` is a labeled result summary, not raw test stdout. Disposable push-suite users and jobs were cleaned.
- Final browser-fixture reconciliation is recorded in `artifacts/continuation-ui-cleanup.json`: all **13 residue counts were 0**, including media-cleanup jobs and push bindings/jobs. The owned Cloudinary asset was removed, and the existing non-fixture account was preserved. An initial broad account count included two concurrent push-suite fixture accounts; those were independently removed by that suite, and final read-only reconciliation confirmed the expected remaining account.

### Release configuration checks

- Local development release preflight exited **0**, with expected warnings for public HTTPS API, EAS project ID, standalone Android maps and FCM setup. It printed no credential values.
- The production preflight correctly fails while release settings are absent. Dynamic Expo configuration preserves the selected branding and resolves the notifications plugin; optional native keys are not invented.
- `git diff --check` found no whitespace errors; Git emitted only line-ending conversion warnings.
- Expo was restarted with `--go --web --offline --clear`. The LAN Android manifest reported host `192.168.1.17:8081`, Expo SDK 58 and `./assets/offbeat-05-icon.png`. The 330 × 330 QR at `artifacts/offbeat-expo-qr.png` was verified for that address. This verifies the running manifest and QR content, not a phone scan; LAN addresses must be refreshed after network changes.
- After the final API restart, the LAN health endpoint reported `status: ok`, `database: connected` and `cloudinary: configured`. Metro's status endpoint reported `packager-status:running`.

### External setup and native checks still required

A public HTTPS API, real EAS project, signing credentials, standalone Android maps key, Firebase/FCM and Apple/APNs configuration remain external setup. Server provider sending stays disabled until that setup is complete. No EAS build, store submission or production deployment has been performed.

There is no usable Android SDK/emulator, connected test phone or iOS runtime in this Windows workspace. Native push permission prompts and foreground/background/closed-app delivery and taps, maps/GPS, SecureStore, offline cold starts and native layout/accessibility remain untested. Browser checks and native bundle exports do not establish these results. See [release-readiness.md](release-readiness.md) for the exact setup and native test matrix.

## Earlier 2 December checkpoint — Render and APK preparation

This checkpoint predates the Render deployment and OpenFreeMap migration recorded below. Its missing-API status and Google Maps key requirements are historical, not current release requirements.

- The user reported Expo Go's generic blue error screen. The local API and Metro responded over loopback and the current LAN address. The Android SDK 58 manifest and its 6,924,193-byte JavaScript bundle returned HTTP 200. This did not establish phone-to-PC connectivity or reproduce the phone's error; its exact cause remained unconfirmed. No firewall rules were changed.
- Expo account access was verified and `@sanujaison/offbeat` was created and linked in `mobile/app.json`, with the selected app icon. No native build or APK had been produced at this checkpoint.
- At that point, preview builds required a public HTTPS API and the linked Expo project. Without an Android Maps key, preview used an explicit external-Maps fallback; production required an embedded Maps key. The preview preflight then failed only for the missing public HTTPS API. The OpenFreeMap migration below superseded those map-key requirements.
- Mobile unit checks passed **32/32**, including five release-configuration checks. Backend unit checks passed **30/30**, including bounded proxy trust, proxied rate limits, unthrottled database-aware health probes and production CORS checks.
- `render.yaml` and the deployment guide prepared one free preview service with manual deploys, Node 22 and no committed secrets. Render sign-in and deployment were still required at this checkpoint; no paid service or deployment had been created yet.
- Publication review excluded environment files, local agent state, credentials and generated test artifacts. The one-off fixture cleanup script was archived under ignored artifacts; configured secret values were not found in the reviewed source candidates.

## Latest 2 December continuation — free maps and hosted API

The earlier missing-Expo-project/public-API status and Google Maps key requirements are historical. The [Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) is linked, and the [Render API](https://offbeat-api-gqgt.onrender.com/api) is deployed and configured for EAS preview builds.

Native maps now use MapLibre React Native 11.5.2 with OpenFreeMap Liberty/Dark styles. Source review confirmed the native attribution control remains enabled and OpenFreeMap has an additional credit link. Expo Go cannot load this native module and uses external Maps links; web retains its existing external-map view. No offline region download or bulk tile collection was added. Provider attribution, free commercial use and runtime requirements were checked against the [OpenFreeMap documentation](https://openfreemap.org/), [terms](https://openfreemap.org/tos/) and [MapLibre Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/).

- Mobile unit checks: **36/36 passed**, including four new map availability/geometry checks. The dependency installation reported **0 audit findings**.
- Preview/production preflight now requires the MapLibre plugin and OpenFreeMap provider setting; no Google Maps key is required. Preview preflight with the Render HTTPS API and Expo configuration introspection both exited **0**. Firebase/FCM credentials remain an independent opt-in push requirement.
- The final Android/iOS/web export completed in `artifacts/free-map-export/`, with log `artifacts/free-map-export-final.log`: web **1,059 modules**, Android **1,441** and iOS **1,444**. Native Hermes bundles and the web index were verified. Parsed source maps confirmed that `SpotMap.native.jsx` and `native-map.js` exactly matched the committed native code. The host retained the process handle after export completion, so no captured final exit code is claimed.
- The online Expo dependency check encountered `ECONNRESET`. The offline bundled SDK check reported dependencies up to date and exited **0**, with its offline reliability warning; it is not recorded as a successful online check.
- EAS Android preview build [`faa23a64-7ff1-4349-a061-50a07341a2ad`](https://expo.dev/accounts/sanujaison/projects/offbeat/builds/faa23a64-7ff1-4349-a061-50a07341a2ad) **finished successfully**, with no reported build error, on **2 December 2026 at 02:42 IST**. It compiled and signed an internal-distribution APK from source commit `e2aec2abb334b62eaeee226f74b784bf31726cbf`, using the configured Render preview environment and Expo-managed Android signing credentials. [Download the preview APK](https://expo.dev/artifacts/eas/XalHbualhMmARGV0VtgiokDBa8Wiz4TpaPXuPLI8N1A.apk). This establishes cloud build completion, not installation or runtime behavior on a phone.
- Downloaded APK inspection exited **0**: `artifacts/offbeat-preview.apk` is **147,742,102 bytes**, with SHA-256 `2667aa40c1ed517bfe14f5cdaca576d201f6894315fc89a3aa03c15872da47d6`. ZIP integrity passed; the manifest and `com/offbeat/app` DEX classes are present. `libmaplibre.so` is included for arm64-v8a, armeabi-v7a, x86 and x86_64. The compiled Hermes bundle contains the exact Render HTTPS `/api` endpoint and both OpenFreeMap Liberty/Dark style URLs. Results are recorded locally in `artifacts/apk-verification.json`. These static checks do not independently verify the APK signature or establish device execution.
- A final read-only live `/api/health` check returned `success: true`, `status: ok`, `database: connected` and `cloudinary: configured`. The Cloudinary status confirms configuration, not a tested upload.
- No Android/iOS map execution or phone push delivery is claimed. Tile loading, attribution interaction, themes, marker selection and location behavior still require testing in the new native build.

## 2 December map-button correction — version 0.1.1

The user reported that selecting Map did nothing with an empty community feed. Explore only mounted the map when spots existed, and the native map also returned nothing for an empty set. Map view now renders a world basemap with zero places; an explicitly requested Near me location centers that empty map. No placeholder place pins or automatic location request are introduced.

- Mobile checks: **40/40 passed**. Three component interaction regressions exercise the actual Explore and native map components with mocked platform bridges: empty Map/List switching, explicit nearby recentering, and filtering the last place out then restoring it. All three fail against the previous implementation. These checks verify React behavior, not Android bridge execution or tile loading on a phone.
- Preview configuration preflight passed. Android export completed into `artifacts/map-empty-export/`; its Hermes bundle and source map are present. Output is recorded in `artifacts/map-empty-export.log`; the host retained its process handle, so no final export exit code is claimed.
- Version 0.1.1 enables preview version-code increments for the update APK. A replacement cloud build and device retest remain pending at this checkpoint.
