# How a Lolly Work deployment fits together

Lolly Work is one server and one PostgreSQL database. The server answers the admin console at `/admin`, the API and share links, and it can serve the Lolly web app at `/`.

::: figure work-deployment-parts
One server, one database and the optional parts.
:::

A Chromium render worker is optional. It adds JPG and PDF exports and tools with scripts. Without the worker, the server renders SVG and PNG. For install commands, start at [Deploy](/info/operate.html).

<!--i:eti-layers-->
## The installations compared

| Installation | Good for | Database migrations | Design-system pack and web app |
|---|---|---|---|
| [Helm](platform-deployment.md) | Kubernetes or Rancher | A Job before each install and upgrade | Volumes you mount |
| [Ready-made package](ready-made-package.md) | One server with HTTPS and password sign-in | The server, when it starts | Included |
| [Compose](install.md#5-container-compose) | One server you set up yourself | The server, when it starts | Mounted from the checkout |
| [Server with Caddy](#single-vm-with-caddy) | A small team on its own domain | The server, when it starts, over the direct database URL | A read-only pack, and a signed web app from the server |
| [YunoHost](install.md#7-yunohost) | Sign-in with YunoHost accounts | The server, when it starts | Included |
| [Local](install.md#1-try-it-on-your-computer) | Development and evaluation | The server, when it starts | Local folders |

The [Lolly appliance](aws-compatible.md#lolly-appliance-preview) is a preview disk image with Lolly Work on K3s.

<!--i:eti-users-->
## One process owns live collaboration

Keep one application replica. One process runs every live editing session, and the chart refuses any other `replicaCount`. More nodes or a redundant database do not make the application highly available.

An upgrade stops the old pod before it starts the new one, so people in a live session reconnect once. [Keep Lolly Work running](operations.md#collaboration-ownership-and-replacement) covers what happens to their edits.

Render workers can scale. Lolly Work keeps jobs in PostgreSQL, and a full worker answers `503` until it has room.

<!--i:eti-image-->
## Two ways to render

To use a render worker, set `config.render.worker.url` and `LW_RENDER_WORKER_SECRET`.

::: cols
## Light (the default)

- The server renders SVG and PNG itself.
- Tools with scripts or heavy HTML answer `501`, and other formats answer `400`.
- Connected apps offer only the formats this instance can make.

## With a render worker

A separately scaled Chromium pod (`workers/render/`, Helm `renderWorker.enabled`).

- Renders tools with scripts, as SVG, PNG, JPG and PDF. With a [signing identity](c2pa.md), each file gets a signed Content Credential.
- Has no database connection. Its one secret is the shared HMAC key.
- Limits renders per pod with `LW_RENDER_MAX_CONCURRENT`. A busy pod answers `503 RENDER_BUSY`, and the autoscaler adds pods.
:::

Measure CPU, memory and disk growth on your own host with your own pack.

<!--i:eti-sliders-->
## Helm values to know

Edit `deploy/helm/values.yaml`. Its comments explain every value. The install commands are in
[Lolly Work on Kubernetes](platform-deployment.md#install-for-production).

- **Official release images are public.** The `lolly-tools` server and worker
  packages need no GHCR credentials. Select qualified immutable digests from the
  release record, and use credentials only for a private mirror you run. A
  disconnected cluster needs verified image transport, such as `docker save` then
  `k3d image import` or `ctr images import` on the node.
- **`instance.baseUrl` must match the address the instance answers on.** It drives
  the OIDC redirect address and the `Secure` cookie flag.
- **Secrets are never generated for you.** Every replica must sign and verify with
  the *same* `LW_SESSION_SECRET` and `LW_LINK_SECRET`, and both must survive rollouts.
  Generate them once, store them safely and rotate them only as planned.
- **The migrate Job updates the schema.** With `migrate.enabled=true` the application
  runs with `LW_AUTO_MIGRATE=false`. The pre-install and pre-upgrade Job applies
  migrations and must succeed before the application starts; startup refuses a
  pending schema.
- **`pack.type` defaults to `none`.** `config.instance.pack` then points at
  `/app/packs/demo`, the small demo pack inside the server image, so an install with
  nothing mounted still serves a catalog. To use your own pack, bake it into an image
  (`COPY packs/ /pack/` on a busybox base), set `pack.image` to it and
  `pack.type: emptyDir`; an init container copies it into the pack volume before the
  server starts. The same `pack.image` works with `pvc` or `existingClaim` to fill a
  persistent volume. Point `config.instance.pack` at the mounted pack.
- **`shell.enabled` defaults to `false`**, so only `/admin` and the API answer. Mount
  a built `shells/web/dist` and set `config.instance.shellDir` to serve Lolly at `/`.
  Under any access mode except `open`, the server does not start with a missing web app
  or one too old to apply policy. `LW_ALLOW_STALE_SHELL=1` overrides that check.
  `shell.image` delivers the web app as `pack.image` does (`COPY shells/web/dist/ /shell/`,
  then `shell.type: emptyDir`), and each rollout copies the web app from the image again.
- **`renderWorker.enabled` defaults to `false`**, so tools with scripts answer `501`
  until a worker exists. The details for turning it on are below.
- **Behind an ingress, set `config.rateLimit.trustedProxyHops: 1`**, or per-address
  limits see only the ingress. Forward WebSocket upgrades (`Upgrade` and `Connection: upgrade`,
  preserving `Origin`, `Cookie` and `Sec-WebSocket-Protocol`) for both `/ws/collab/*` (live
  session rooms) and `/ws/workspace` (workspace browse presence, thread events and inbox badges)
  to the single application owner pod, with an idle read timeout above 60 seconds so 30-second
  keepalive pings keep the socket open.
- **Some secrets have no chart value of their own.** Supply them through `extraEnv`, for
  example `LW_RENDER_API_URL_SECRET` for the
  [render API migration](move-from-render-api.md)'s signed result URLs.
- **Alerts and a dashboard are optional.** `metrics.prometheusRule.enabled` installs
  suggested alerts as a `PrometheusRule`, and `metrics.grafanaDashboard.enabled` a
  Grafana dashboard for the sidecar. Both are off by default and read only what
  `/metrics` exports ([metrics and alerts](metrics.md)). For admission policy, the
  repository has a [Kubewarden policy set](admission-policy.md) that you apply
  separately.

::: details Turning on the render worker
When you enable the worker, also set `config.render.worker.url` to the worker Service
and `renderWorker.webBase` to the canonical HTTPS web app address with trusted TLS.
Prefer a sandboxed `runtimeClassName` such as gVisor or Kata, because the worker renders
the least trusted content.

The browser inside the worker needs a [secure context](https://www.w3.org/TR/secure-contexts/)
for Web Crypto. A plain HTTP cluster Service address is fine for the HMAC worker API,
but fails as the browser's web app address. HTTP addresses are accepted only for
explicit `localhost`, `127.0.0.1` or `[::1]` development. Give an address without
credentials, query strings or fragments; a base path is supported. Keep certificate
checks on and renew certificates at the edge.

For a public HTTPS origin, allow DNS and public TCP 443 egress. A private HTTPS edge
needs a declared origin and a narrow egress rule for its real address and port.

To prove it, run a complete signed-in Lolly Work render and follow its durable status.
Then compare the downloaded output's size and SHA-256. A direct raster request or a
healthy worker probe does not exercise the web app's export or read tickets.
:::

::: details An employee-only first release
The source checkout includes an optional `deploy/helm/values-internal.yaml` policy
overlay, with instructions in `deploy/helm/INTERNAL-RELEASE.md`. Merge it with your
existing environment configuration, and collect evidence from staging before you
promote to production.
:::

### A small K3s or RKE2 cluster

`deploy/helm/values-small-suse.yaml` sets explicit CPU, memory and temporary disk
budgets for a small K3s or RKE2 candidate. It keeps one application owner and leaves
the render worker, the pack image and the signed web app as opt-ins. Merge it before
your reviewed instance values, and review the rendered output before you install:

```sh
helm template lolly-work deploy/helm \
  -f deploy/helm/values-small-suse.yaml -f instance-values.yaml
```

Supply the same application and database Secrets, instance configuration and ingress
as any production install. The profile does not create a cluster, database, shared
collaboration relay or backup service.

::: details Image digests, placement and temporary storage
Pin `image.digest` and `renderWorker.image.digest` to the SHA-256 digests of the
application images you publish. A digest replaces `image.tag`; an empty digest keeps
the tag. The application and the migration Job share one image reference.
`imagePullSecrets` also reaches render workers. Set `renderWorker.imagePullSecrets`
only when that tier needs different credentials (`null` inherits, `[]` opts out).
Worker `nodeSelector`, `tolerations`, `affinity` and `topologySpreadConstraints` let
larger clusters keep browser workloads apart.

The profile bounds `/tmp`, the pack and web app `emptyDir` copies and their init
containers. Set `tmp.sizeLimit`, `pack.emptyDir.sizeLimit`, `shell.emptyDir.sizeLimit`
and `renderWorker.tmp.sizeLimit` for your actual release sizes; empty values keep the
existing behaviour. Container `ephemeral-storage` budgets also cover writable layers
and logs. Image cache, database growth and rollback releases need separate node disk
space. Pack and web app copies can be reproduced; durable records and uploaded asset
bytes belong in PostgreSQL or the configured object store.

For browser exports, enable the worker and supply its matching secret and web app
address. Then point `config.render.worker.url` at its Service. The small profile
starts with one worker and one render at a time, and its autoscaler is off. Turning
the autoscaler on needs spare node capacity and metrics. Measure shared editing,
renders and recovery on the chosen host before you switch over.
:::

::: details What the cluster must provide
Pull from the [Rancher Application Collection](https://apps.rancher.io/applications)
where you can.

| Component | Required? | Notes |
|---|---|---|
| PostgreSQL 17 or 18 | **yes** | the only hard outside service; CI and Compose use 17, the SUSE profile pins 18.6 |
| Ingress (nginx) | in practice | the chart ships the Ingress template |
| cert-manager | in practice | TLS; an annotation example is in `values.yaml` |
| Keycloak or any OIDC provider | yes, for single sign-on | any OIDC provider works; `idp.displayName` is the label people see |
| kube-prometheus-stack | optional | ServiceMonitor template included; `/metrics` needs a token |
| OpenTelemetry Collector | optional | `otel` values send traces, metrics and logs over OTLP/HTTP; off by default ([details](operations.md#opentelemetry-export)) |
| Node.js base image | yes | default Node 26 Alpine; SUSE BCI `bci/nodejs:24-base` is the separately qualified alternative |
| S3-compatible object store | optional | only for the S3 catalog provider |
| Chromium worker image | optional | built in the repository from `workers/render` |

Everything else ships inside the server. There are no CDN assets (the console works
air-gapped, with its fonts included) and no Redis, queue or cache tier. No outside
service sits in the serving path.
:::

The [SUSE deployment runbook](../deploy/suse/README.md) covers cluster and storage
choices, preferred image sources and Application Collection dependencies.

## RKE2 and K3s

::: logos
![Rancher](img/rancher-icon.svg) ![K3s](img/k3s-icon-color.svg) ![Helm](img/helm-icon-color.svg)
:::

The chart uses core Kubernetes objects, so it runs on any conformant cluster. **Tested on** K3s 1.35: install, repeated upgrades and a rollback. The render worker's sandbox was also measured on RKE2 1.35.

::: details Notes for K3s, small machines and ARM
- **Pinned installer.** `deploy/suse/k3s.lock.json` (amd64) and `deploy/suse/k3s.arm64.lock.json` (arm64) use v1.34.12+k3s1. On openSUSE Leap 16.1 Immutable, the first run adds SUSE's `k3s-selinux` policy and asks for a reboot, and the second run installs K3s.
- **Datastore.** K3s defaults to SQLite, which suits a single server node. A
  multi-server control plane needs K3s's embedded etcd, a choice Rancher makes for
  you when it provisions one, as RKE2 always does.
- **Ingress.** An empty `ingress.className` uses the cluster's default. Check the
  controller and TLS configuration on your platform.
- **Small machines.** The evaluation requests 100m of CPU and 192 MiB. The render worker
  needs about 2 GB per pod, so on a small machine leave it off or point
  `render.worker.url` at a worker on larger hardware.
- **ARM nodes.** Release images are for amd64 and arm64.
:::

<!--i:eti-globe-->
## Hosting and operating-system choices

On a SUSE stack, use SLES with Rancher Prime or openSUSE Leap with Rancher Community.
[UpCloud and Evroc](cloud-deployment.md) have infrastructure modules, and
[AWS and MulgaDC Spinifex](aws-compatible.md) have a guide. The host setup scripts support
openSUSE; another operating system needs its own preparation.

A provider or an operating system does not make an instance compliant. Optional
connections to asset libraries, identity, email and AI services still reach outside your network, so list
them before you claim sovereign or offline operation.

<!--i:eti-box-->
## Single server with Compose

The commands are in [Install Lolly Work, section 5](install.md#5-container-compose).
Two details to know:

- The Compose file uses the fail-if-unset form for both `LW_` secrets, so `up` stops
  without `.env`.
- Docker creates a *folder* at a missing mount source, so a missing `instance.json`
  in the repository root makes the server read a folder as its configuration. The
  mounted file is the one you wrote in
  [section 2](install.md#2-your-first-real-instance).

`instance.json` and `packs/` are mounted read-only from the repository root.
`LW_AUTO_MIGRATE` keeps its default (`true`), so the server applies
pending migrations when it starts. The server waits for the database's `pg_isready`
health check first, because its migration step retries a refused connection for
only about 10 seconds and a database's first start can take longer.

An optional `garage` profile adds an S3-compatible file store on the Compose network;
[section 5](install.md#5-container-compose) has the steps.

The web app is not mounted by default, so only the console and API answer. A
commented-out mount in `docker-compose.yml` shows how to bind a built
`shells/web/dist` and point `instance.shellDir` at that build. The same startup guard as Helm
applies.

<!--i:eti-monitor-->
## Single VM with Caddy

`deploy/vm/` runs a private instance on one server. Caddy handles TLS and routing.
The Lolly Work server, built from `deploy/compose/Dockerfile`, runs the live co-editing
gateway in its own process, and a PostgreSQL database stores the records and the
asset bytes. For repeatable VM creation, use the
[UpCloud and Evroc modules](cloud-deployment.md); the default VM deployment keeps an
external database and the existing public API proxy.

- With `instance.shellDir` set, Caddy sends web app requests to the Lolly Work server, which
  serves the signed web app itself. Otherwise Caddy proxies the public web app with
  the session cookie removed.
- Public open-source API functions continue through the public API proxy until a
  standalone replacement is qualified. Control-plane paths, `/ws/collab/<session>` and
  `/ws/workspace` go to the Lolly Work server with WebSocket upgrade headers intact.
- `node scripts/build-caddyfile.ts` writes `deploy/vm/Caddyfile`.

The [VM runbook](../deploy/vm/README.md) lists the scripts that create the host, write secrets, push a release and check the result. Its lolly.ing example is a record of an old deployment, so do not run it against a production domain.

::: details Use a database that scales to zero
**On a database that scales to zero**, two settings matter. `LW_BACKGROUND_POLL_MS=0`
stops the render and automation runners checking for work every second; work still
runs at startup, on submission and after each finished item. With `0`, a pending job
callback still sets one timer for its next attempt, so the database may wake for up
to about 45 minutes after a job, durable render or batch with a callback settles. Use a TCP connect as the
container health check, because every HTTP request reads the database. Migrations run
over `DATABASE_URL_UNPOOLED` when it is set and take a transaction-level lock, so a
connection pooler cannot keep the lock after the runner leaves.
:::

<!--i:eti-unlink-->
## Air-gap

The console has its own assets and fonts, and packs and the engine can be local. Before you cut the network:

1. [Mirror each download](official-installations.md#external-services-and-mirrors): images, charts, web app, models and certificates.
2. List every outside service you turned on, such as asset libraries, single sign-on, email and certificate renewal.
3. Test the work people and agents do with outbound access denied.

Next: [every setting](configuration.md), [upgrades, backups and monitoring](operations.md) and [what is not production-ready](status.md).
