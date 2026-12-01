# Release configuration and native validation

The selected **Offbeat Wordmark / option 05 from the second concept set** is configured separately in `mobile/app.json`. `mobile/app.config.js` preserves that branding and adds native integration settings from the environment.

The [Offbeat Expo project](https://expo.dev/accounts/sanujaison/projects/offbeat) has been created and linked in `mobile/app.json` as project `67a793a5-29b4-40ce-bba4-c80aa2b4d375`. Render sign-in and API deployment are still required; see [render-deployment.md](render-deployment.md). No EAS build has been submitted and no APK has been produced. Firebase/Apple push and signing setup remain separate from linking the Expo project.

## Configuration files

| File | Responsibility |
| --- | --- |
| `mobile/app.json` | Brand assets, app name, scheme and platform identifiers |
| `mobile/app.config.js` | Real Expo project ID, notification plugin/channel, optional Android maps key and Firebase file |
| `mobile/eas.json` | Development client, iOS development simulator, internal preview and production profiles |
| `mobile/scripts/release-preflight.cjs` | Local configuration inspection; prints check labels, never environment values |

The profiles select explicit EAS environments. Production uses remotely managed build numbers and increments them when a build is requested. All profiles currently share the app identifiers; installing another profile can replace an existing installation. [EAS profiles](https://docs.expo.dev/build/eas-json/) and [build versions](https://docs.expo.dev/build-reference/app-versions/).

## External setup still required

1. **Deploy the API to a public HTTPS address.** Configure Atlas access, Cloudinary, production browser origins and server secrets at the host. Set `EXPO_PUBLIC_API_URL` to the deployed API base, including `/api`. This value is public and bundled into the client; it must contain no credentials. The local LAN value remains appropriate for development.
2. **Keep builds linked to the existing Expo project.** The project UUID is already stored in `mobile/app.json`; an `EAS_PROJECT_ID` environment override is optional and must identify the intended project. Configure server `EXPO_PROJECT_ID` to match when enabling push. Keep private Expo access credentials out of client configuration. Shell/EAS values override local dotenv values. The preflight reads local dotenv files but does not fetch remote variables. [EAS environment configuration](https://docs.expo.dev/eas/environment-variables/usage/).
3. **Configure embedded Android maps for production.** Enable Maps SDK for Android in your Google Cloud project and set `GOOGLE_MAPS_ANDROID_API_KEY`. Restrict the key to that API, the app's Android package and the correct signing SHA-1 fingerprints, including the Play app-signing certificate for store distribution. A key embedded in an app is not a server secret. A preview APK can omit this key: it disables the embedded Android map and provides external Maps links. Expo Go keeps its supported map preview. The current iOS view uses Apple Maps and needs no Google iOS key. Rebuild after changing native configuration. [Expo maps setup](https://docs.expo.dev/versions/latest/sdk/map-view/).
4. **Configure Android push credentials.** Download the Firebase **app configuration** `google-services.json` for the matching Android package. Point `GOOGLE_SERVICES_JSON` to that file locally or provide it through an EAS file environment variable. Upload the separate private FCM V1 service-account credential to Expo credentials management; never put that private key in the app or substitute it for the app configuration. [FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/).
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

Both preview and production checks require a valid public HTTPS API URL and real-project UUID format. The default production check also requires a standalone Android maps key. Preview can omit the maps key only when the app configuration explicitly disables the embedded Android map and selects its external Maps fallback. `--push` additionally requires Android Firebase app configuration and checks its package match; it rejects a service-account private key. No network call is made, so UUID/key format checks do not establish ownership, billing, provider access or reachability. Apple credentials require a separate manual check.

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

These commands are instructions for a future build, not a record of executed builds. No auto-submit or store deployment profile is configured.

## Native test matrix — not yet executed

No compatible native runtime or test hardware is available in this workspace. The following checks remain separate from unit tests, browser tests and bundle exports.

| Area | Android development/preview build | iOS development/preview build |
| --- | --- | --- |
| Identity and layout | Logo, launch screen, small/large text, keyboard, safe areas, System theme changes | Same, including keyboard dismissal and home-indicator spacing |
| Authentication | SecureStore restore, rotation, offline start, logout, account deletion and account switching | Same; verify secure storage after app restart |
| Photos | Permission allow/deny, picker cancellation, upload, cached-photo fallback | Same with iOS library permission states |
| Maps and location | Embedded map with a valid key; key-free preview fallback and external Maps links; directions, approximate/denied location and accurate one-time check-in | Apple Maps, directions, reduced/denied accuracy and one-time check-in |
| Messaging | Foreground/background reconnect, unread boundary, duplicate Send retry, block/revocation | Same, including suspend/resume |
| Push opt-in | Permission allow/deny, Android channel, token registration and explicit disable | Permission allow/deny, APNs registration and explicit disable |
| Push delivery | Foreground, background and closed-app notification; tap to correct route; sign-in recovery; logout cancels queued work (already handed-off alerts may still arrive) | Same with a correctly signed APNs-capable build |
| Offline copies | Cold offline start, cached cards/images, no write actions, reconnect pruning, logout cleanup | Same |
| Release artifact | Signed APK preview/AAB production; correct environment and signing certificate | Correct bundle ID, provisioning and distribution build |

Use a native development build rather than Expo Go for remote push. Current Expo documentation supports a physical Android/iOS device, an Android emulator with Google Play services, or an eligible iOS simulator (Xcode 14+, macOS 13+, iOS 16+). These requirements do not mean such a runtime was available or tested here. [Push setup and supported runtimes](https://docs.expo.dev/push-notifications/push-notifications-setup/).

Record actual device model/runtime, OS version, build profile and observed results in [verification.md](verification.md) after testing. An accepted provider ticket alone is not evidence that a notification appeared on the device.
