# Offbeat API

Run `npm install` and `npm start` from this directory. Configuration comes from the ignored `.env`; `.env.example` lists the required keys. The database name is selected separately from the original MongoDB URI. Never point the disposable smoke checks at production.

For Render, use the repository-root Blueprint and [deployment guide](../docs/render-deployment.md). Hosted environment variables take precedence over `.env`; Node 22 is the supported runtime.

## Verification

`npm test` runs the local validation, ranking and privacy tests. Live checks use the configured development Atlas and Cloudinary services, create uniquely identified fixtures, and clean only those fixtures:

- `npm run smoke` — authentication, refresh races, profile and avatars.
- `npm run smoke:spots` — canonical places and owned photo uploads.
- `npm run smoke:posts` and `npm run smoke:privacy` — social interactions and visibility.
- `npm run smoke:visits` — visit evidence, reputation caps and reversals.
- `npm run smoke:community` — collections, preferences, conversations and Socket.IO.
- `npm run smoke:account` — deletion, retained community content and storage cleanup.
- `npm run smoke:lifecycle` — mutation leases, rollback and deletion races.
- `npm run smoke:push` — remote notification lifecycle using a fake provider only; external HTTP sends are forbidden by the test harness.

## Account deletion

`DELETE /api/users/me` requires a current access token and `{ "password": "current password" }`. It returns 204 only after the database transaction commits. Incorrect passwords return 401 `invalid_credentials`; an active upload or other account mutation returns 409 `account_busy` without deleting anything. Failed transactions roll back the account, its sessions and all database cleanup together.

Authenticated mutations hold renewable five-minute account leases, released before their responses. Expired leases are pruned on the next mutation. Deletion locks the account, removes all its sessions, and removes the identity, credentials, private visits, saves, collections, notifications, reputation records and owned stories. Other explorers' counters and helpful awards are repaired. The disconnected account cannot use previously issued access or refresh tokens.

Canonical place identity and public details remain so other explorers' experiences and visit evidence survive. Creator attribution and the removed account's photos are erased. Comments on other explorers' posts become anonymous empty placeholders; replies remain. Deleting an owned post removes its attached thread. Sent private messages lose identity, text and attachments but leave a “Message removed” placeholder for the other participant; messages written by that participant remain. Opaque conversation membership identifiers are retained for that participant's history, without a surviving user profile or credentials.

## Photo cleanup

Deletion places exact server-owned Cloudinary identifiers in the `MediaCleanup` queue inside the same transaction. They disappear from application responses immediately. The API worker processes up to five jobs every 30 seconds, with bounded backoff and at most five failed attempts. Successful and already-missing assets remove their jobs; exhausted jobs remain `failed` and emit a safe operator log containing the job ID, never account credentials.

Run `npm run cleanup:media` to process up to 20 ready jobs. After resolving provider/configuration issues, run `npm run cleanup:media -- --retry-failed` to reset failed jobs and process a batch. The queue accepts only the fresh application upload namespace. Do not remove failed job records until storage deletion has been verified.

## Realtime deployment

Socket.IO authenticates `auth.token`, joins only the authenticated user's room, and accepts no client mutation events. REST performs all writes. Token expiry, logout and account deletion disconnect sessions; outbound events recheck session validity. Clients reload authorized REST data on reconnect. Current room delivery runs in one API process; a multi-process deployment needs a shared Socket.IO adapter before claiming cross-worker realtime delivery. Stored conversations and notifications remain durable regardless of socket delivery.

Location confirmation checks a single fresh foreground observation. Raw historical coordinates are never stored in visits. Public reputation reports published contributions and location evidence, not independent moderation or a guarantee of trust.

## Remote notifications

Remote delivery is disabled by default. Configure a native Expo/EAS project and its Android FCM v1 / iOS APNs credentials first, then set server-only configuration:

```dotenv
EXPO_PUSH_ENABLED=true
EXPO_PROJECT_ID=your-mobile-project-uuid
EXPO_ACCESS_TOKEN=your-server-only-token-if-enhanced-push-security-is-enabled
```

The project UUID must match the mobile build. Keep the Expo access token out of mobile configuration and source control. Expo's enhanced push security is recommended before public release. The application uses the fixed Expo send/receipt endpoints; clients cannot choose a delivery URL. Setup references: [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/), [sending and receipts](https://docs.expo.dev/push-notifications/sending-notifications/).

`GET /api/users/me/push-devices` returns `{available,enabled,projectId,devices:[{id,platform,createdAt,updatedAt}]}` for the authenticated session. `POST` at the same path accepts `{expoPushToken,platform,projectId,registrationId?}` after explicit device permission. `DELETE` accepts `{}` to revoke that session's registration, or an optional `expoPushToken` constrained to the same owner/session. Responses never return raw tokens or token hashes. Each session has one registration; each account can register up to five devices. Registration is bound to the server refresh session, so normal access-token refresh preserves opt-in while logout and account deletion remove it.

The optional `registrationId` is a 16–80 character alphanumeric/underscore/hyphen generation marker. A native token-change callback sends a new marker even when the Expo token string is unchanged; request retries reuse that marker. This prevents a late invalid-token receipt from deleting a newer native registration. Ordinary repeated registration stays idempotent.

Notification creation and its per-device outbox records commit in the same database transaction. Workers claim bounded batches with leases and fresh clocks. Immediately before handoff, another transaction rechecks and locks the account preference, session, device generation, unread notification, block state and referenced resource. Disabled preferences, read notifications, private/deleted content, missing conversation membership, revoked sessions and transferred devices suppress queued sends. An external handoff already authorized and in flight cannot be recalled by a later logout, block or permission change; offline logout cannot reach the server until connectivity returns. Generic text and authenticated tap resolution limit what an already accepted notification can reveal.

Every lock-screen message says only “Offbeat” and “You have new activity on Offbeat.” Data contains only `notificationId`, `recipientId`, and an allowlisted `{type,id}` reference. It never contains message text, location history, email, sender names, arbitrary URLs or credentials. Native clients must match the current recipient and resolve the notification again through the authorized API before navigation. Android uses channel `offbeat-activity`.

Send retries are bounded to five attempts with backoff. Accepted tickets are checked for receipts after 15 minutes; missing receipts have six bounded retries. Deliveries expire after 24 hours, and outbox history is removed after seven days. `DeviceNotRegistered` removes the affected registration and cancels its pending jobs. Provider acceptance is not proof that a person saw a notification, and network ambiguity can produce duplicate presentation; the application does not promise exactly-once push delivery. Run `npm run push:status` to inspect aggregate state/error counts without exposing tokens. Failed jobs are retained until expiry for diagnosis; configuration errors should be fixed before enabling further sends.

The fake transport suite validates database concurrency and privacy gates but does not validate Apple/Google credentials or background OS behavior. Actual delivery requires a compatible native development/production build and a device or supported simulator/emulator; Expo Go is not the remote-push test environment. Validate foreground/background/killed-app taps, permission denial, account switching, token rotation and logout on Android and iOS before claiming device certification.
