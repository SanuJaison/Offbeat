# Release configuration and native validation

The selected **Offbeat Wordmark / option 05 from the second concept set** is configured separately in `mobile/app.json`. `mobile/app.config.js` preserves that branding and adds native integration settings from the environment.

The [Offbeat Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) is linked in `mobile/app.json` as project `67a793a5-29b4-40ce-bba4-c80aa2b4d375`. The [Render API](https://offbeat-api-gqgt.onrender.com/api) is deployed and configured in the EAS preview environment; see [render-deployment.md](render-deployment.md). The [Android preview build containing MapLibre](https://expo.dev/accounts/sanujaison/projects/offbeat/builds/faa23a64-7ff1-4349-a061-50a07341a2ad) completed successfully with Expo-managed signing credentials; [download the APK](https://expo.dev/artifacts/eas/XalHbualhMmARGV0VtgiokDBa8Wiz4TpaPXuPLI8N1A.apk). Firebase/Apple push and Apple signing remain separate setup. Native map execution and phone push delivery have not been tested.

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
| Identity and layout | Logo, launch screen, small/large text, keyboard, safe areas, System theme changes | Same, including keyboard dismissal and home-indicator spacing |
| Authentication | SecureStore restore, rotation, offline start, logout, account deletion and account switching | Same; verify secure storage after app restart |
| Photos | Permission allow/deny, picker cancellation, upload, cached-photo fallback | Same with iOS library permission states |
| Maps and location | OpenFreeMap Liberty/Dark tiles, attribution, markers, failure fallback, directions, approximate/denied location and accurate one-time check-in | Same MapLibre/OpenFreeMap checks, reduced/denied accuracy and one-time check-in |
| Messaging | Foreground/background reconnect, unread boundary, duplicate Send retry, block/revocation | Same, including suspend/resume |
| Push opt-in | Permission allow/deny, Android channel, token registration and explicit disable | Permission allow/deny, APNs registration and explicit disable |
| Push delivery | Foreground, background and closed-app notification; tap to correct route; sign-in recovery; logout cancels queued work (already handed-off alerts may still arrive) | Same with a correctly signed APNs-capable build |
| Offline copies | Cold offline start, cached cards/images, no write actions, reconnect pruning, logout cleanup | Same |
| Release artifact | Signed APK preview/AAB production; correct environment and signing certificate | Correct bundle ID, provisioning and distribution build |

Use a native development build rather than Expo Go for remote push. Current Expo documentation supports a physical Android/iOS device, an Android emulator with Google Play services, or an eligible iOS simulator (Xcode 14+, macOS 13+, iOS 16+). These requirements do not mean such a runtime was available or tested here. [Push setup and supported runtimes](https://docs.expo.dev/push-notifications/push-notifications-setup/).

Record actual device model/runtime, OS version, build profile and observed results in [verification.md](verification.md) after testing. An accepted provider ticket alone is not evidence that a notification appeared on the device.
