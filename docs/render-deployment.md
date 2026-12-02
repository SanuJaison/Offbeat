# Deploy the Offbeat API on Render

The repository-root `render.yaml` configures **one Node 22 web service** from `server/`, with `npm ci`, `npm start`, and `/api/health`. It selects Free for previewing and enables automatic deploys on commits to `main`. The existing service is [offbeat-api-gqgt.onrender.com](https://offbeat-api-gqgt.onrender.com/api/health). The app listens on `0.0.0.0` and Render's `PORT`; do not copy the local `PORT=4000` setting. See [Render web services](https://render.com/docs/web-services), [Blueprint fields](https://render.com/docs/blueprint-spec), and [Node versions](https://render.com/docs/node-version).

## First deployment

1. Push the reviewed code to `SanuJaison/Offbeat` on GitHub. In Render, choose **New → Blueprint**, connect that repository, and use `render.yaml` on `main`. Review the service region before creation; a region near the Atlas cluster reduces network latency.
2. Supply the prompted settings below in Render's private environment editor. Do not upload `server/.env` to GitHub. Render generates the two different JWT secrets. `sync: false` prompts apply at initial Blueprint creation; add future secrets in the dashboard.
3. Add the service's **Connect → Outbound** CIDR ranges to the Atlas project's Network Access list. Use a database user allowed to read/write the selected database and create its indexes. This API uses MongoDB transactions, so it needs Atlas/a replica set. Do not replace the allowlist with unrestricted access. See [Render outbound ranges](https://render.com/docs/outbound-ip-addresses).
4. Start the deploy. If it began before Atlas was allowed, retry it after correcting Network Access. Startup connects to MongoDB and initializes indexes before accepting requests. No seed, reset, or database deletion runs on deployment.
5. Open `https://YOUR-SERVICE.onrender.com/api/health`. Expect HTTP 200 with `data.status: "ok"`, `database: "connected"`, and `cloudinary: "configured"`. Database disconnection returns 503. Probe requests are excluded from the request limiter. See [Render health checks](https://render.com/docs/health-checks).
6. Set the mobile build's `EXPO_PUBLIC_API_URL` to `https://YOUR-SERVICE.onrender.com/api`, then rebuild/restart it as appropriate. Sign in again because this deployment has its own signing secrets. Verify sign-in, an owned photo upload, and two-account realtime messaging before release.

## Automatic deploys

The Blueprint now sets `autoDeployTrigger: commit`. In the existing service, **Settings → Auto-Deploy → On Commit** enables redeployment after pushes to `main`. If the Blueprint has not applied the changed setting, open **Offbeat Blueprint → Manual sync** once. Blueprint configuration sync and service code deployment are separate settings; check the service's Auto-Deploy value after sync. Manual Deploy remains available. See [Render automatic deploys](https://render.com/docs/deploys#configuring-auto-deploys).

Render deploys only the backend in `server/`. Mobile UI changes still require an Expo Go reload during development or a newly built APK for installed previews.

## Environment values

| Setting | Value to provide |
| --- | --- |
| `MONGODB_URI` | Existing Atlas connection URI with database-user credentials; secret. |
| `MONGODB_DB_NAME` | Explicit target database. `offbeat_fresh` contains the current rebuilt app; use a distinct name if intentionally separating production. This choice does not copy data. |
| `CLOUDINARY_CLOUD_NAME` | Existing Cloudinary cloud name. |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Existing provider credentials; keep server-only. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Generated independently by the Blueprint. Preserve them across deployments; rotation signs users out. |
| `CORS_ORIGINS` | Optional dashboard value: exact trusted web origins, comma-separated, without paths/trailing slashes. Leave unset for native-only access. Never use `*`. |
| `EXPO_PUSH_ENABLED` | Starts as `false`. Native notifications require a configured EAS project, FCM/APNs credentials and device verification first. |
| `EXPO_PROJECT_ID`, `EXPO_ACCESS_TOKEN` | Add later when enabling push; project UUID must match the mobile build. Expo access token is server-only when enhanced push security is enabled. |

No persistent disk is needed: MongoDB stores data and queues; Cloudinary stores images. Health only verifies Cloudinary configuration is present, not that its credentials work.

## Proxy and runtime limits

The Blueprint sets `TRUST_PROXY_HOPS=1`; direct local development defaults to `0`. This bounds trust in forwarded addresses, so a caller cannot reset its limit by adding arbitrary leftmost addresses. Validate the hop count against the actual deployed proxy path before adding a CDN/custom proxy; never set unrestricted trust. Rate-limit counters currently live in one process. See [Render's proxy guidance](https://render.com/articles/how-render-handles-ddos-attacks) and [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/).

Keep one API instance: Socket.IO room delivery and rate limits need shared adapters/stores before horizontal scaling. Deploys reconnect sockets; persisted messages remain available through REST.

Free services sleep after idle periods and have cold starts. In-process push receipt checks and media cleanup pause while the service is asleep; durable jobs resume when it wakes. This preview configuration does not provide always-on notification processing. Review an always-on service separately before a public launch; no paid service has been selected. See [Render Free limitations](https://render.com/docs/free).

Run `npm test` in `server/` for local checks. Never run the disposable Atlas/Cloudinary smoke scripts against the production database. For push setup and operational queue commands, see [the API README](../server/README.md#remote-notifications).
