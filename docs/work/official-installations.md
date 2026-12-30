# Official installation routes

Each Lolly Work package has a different test record. This page lists what passed, how to verify a download and how to mirror every file for a restricted network. To pick a host, start at [Deploy](/info/operate.html).

<!--i:eti-badge-check-->
## What each route has passed

| Package | Version | What passed | Not run yet |
|---|---|---|---|
| [Helm chart](https://github.com/lolly-tools/lolly-work/tree/main/deploy/helm) | %work{chart} | Install, repeated upgrades and a rollback on K3s | An install from Rancher's app catalogue |
| Server and render worker images | %work{version} | Signed for amd64 and arm64. Automated tests run the server on both | The render worker on arm64 |
| [Ready-made package](https://github.com/lolly-tools/lolly-work/tree/main/deploy/marketplaces) | %work{package} | Install, sign-in, export, restart and a database restore on amd64 and arm64 | A recovery on a second host |
| [YunoHost](https://github.com/lolly-tools/lolly-work_ynh) | %work{package} | Install, upgrade, backup, restore and a change of address on Debian 12, amd64 | arm64 |
| [UpCloud](https://github.com/lolly-tools/lolly-work/tree/main/deploy/upcloud) | 1.1.1 | The ready-made package on Ubuntu 24.04, with HTTPS, sign-in, a reboot and a restore | A machine made by the infrastructure module |
| [MulgaDC Spinifex](aws-compatible.md) | 1.1.3 | The ready-made package on Debian 13, new and updated from 1.1.1 | Amazon Web Services |
| [Evroc](https://github.com/lolly-tools/lolly-work/tree/main/deploy/evroc) | | The module passes the provider's configuration checks | A machine on Evroc |
| [Dokploy](https://github.com/lolly-tools/lolly-work/tree/main/deploy/dokploy) | %work{package} | | An import into a running Dokploy |
| [Coolify](https://github.com/lolly-tools/lolly-work/tree/main/deploy/coolify) | %work{package} | | An import into a running Coolify |

Test your own instance before you rely on a package. [Check before production](production-readiness.md) has the list.

::: details Where the test records are
- The [qualification record](https://github.com/lolly-tools/lolly-work/blob/main/deploy/marketplaces/QUALIFICATION.md) has the UpCloud run of 16 October 2026 and the MulgaDC Spinifex run of 29 October 2026.
- YunoHost's package_check passed install, upgrade, backup, restore and change of address for `1.3.0~ynh1` on 18 December 2026. Its overall level is 0 until the package is in YunoHost's catalogue. The static `lolly_ynh` package is discontinued.
- The [channel record](https://github.com/lolly-tools/lolly-work/blob/main/deploy/marketplaces/CHANNELS.md) shows which release each channel has.
- Coolify and Dokploy do not list Lolly Work in their catalogues.
:::

**The Helm chart repository** is at
`https://github.com/lolly-tools/lolly-work/releases/download/helm-index`. The chart is on [Artifact Hub](https://artifacthub.io/packages/helm/lolly-work/lolly-work), where the project is a verified publisher. [Lolly Work on Kubernetes](platform-deployment.md) has the commands.

### YunoHost package checks

::: details For maintainers: check a YunoHost release
`scripts/yunohost-release.ts` generates the source addresses and checksums, so do not edit them by hand. Before a release:

1. Run the [package linter](https://github.com/YunoHost/package_linter).
2. Run [package_check](https://github.com/YunoHost/package_check) on a throwaway Linux host with Incus or LXD. It installs, upgrades, moves, backs up and restores the app.
3. Keep the test logs and the archive checksums.

Catalogue registration and the working state are separate checks. They stay pending until the package is registered.
:::

<!--i:eti-shield-check-->
## Release verification

Every release is signed. The digests and signatures of the images are in `release-source-images.json` on the [Lolly Work %work{version} release](https://github.com/lolly-tools/lolly-work/releases/tag/v%work{version}).

**Container images.** Check the server image by digest, then the worker image the same way:

```bash
cosign verify ghcr.io/lolly-tools/lolly-work-server@sha256:<digest> \
  --certificate-identity https://github.com/lolly-tools/lolly-work/.github/workflows/release.yml@refs/tags/v%work{version} \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

For another release, change the version at the end of the identity. The 1.1.1 server image is the exception: its identity ends in `refs/heads/main`.

**The Helm chart.** [Check the chart signature](platform-deployment.md#check-the-chart-signature) has the commands.

**The web app archive.** The ready-made package and the YunoHost package check its checksum when they download the archive from `lolli.li`.

**Your data.** Accounts, projects, uploads, password hashes and the audit log are in your PostgreSQL database. [Server surface](/info/trust/server-surface.html) lists what each server receives.

<!--i:eti-globe-->
## External services and mirrors

The packages download from public services. For a network with no internet access, read [air-gap](deployment.md#air-gap) too.

::: details Every address the packages contact
| Source | Used for | When it is contacted | Your own copy |
|---|---|---|---|
| `ghcr.io/lolly-tools` | The Lolly Work server image for Helm, the ready-made package (including UpCloud) and Dokploy; the optional render worker image. YunoHost uses the `lolli.li` Lolly Work archive instead | Image pull at installation and update. Kubernetes also pulls on any node without the image | Copy each multi-platform image by digest into your registry |
| `docker.io/library` (Docker Hub) | PostgreSQL 17 and Caddy images in the ready-made package; PostgreSQL in the Dokploy blueprint | Image pull at installation and update | Copy by digest. The same digests are also at `public.ecr.aws/docker/library/postgres` and `public.ecr.aws/docker/library/caddy` |
| `lolli.li`, release archives | The matching neutral web app archive (ready-made package, Dokploy, YunoHost); the YunoHost Lolly Work archive | First start of each release; restarts reuse the extracted content | Serve the checksum-verified archive from your own HTTPS server and set `LW_SHELL_URL` |
| `lolli.li`, model files | On-device model files the web app fetches in the browser | In each person's browser, the first time they use a model feature | Set `instance.modelOrigin` to your mirror or `null` when the web app requests `/models/...` through the server; see [model files](#model-files) |
| Public ACME certificate authorities | cert-manager when you configure it; Caddy's automatic HTTPS in the ready-made package; Dokploy's proxy | At first start and before every renewal. The authority must also reach the host on TCP 80 or 443 | An internal ACME server or a certificate you supply; see [certificates](#certificates-without-public-acme) |
| Your OIDC provider, when used | Single sign-on with `LOLLY_AUTH_MODE=oidc` | Every sign-in, from the server and the browser | A provider inside your network, or built-in email and password sign-in |
| GitHub and the npm registry | Chart releases; source checkout and `pnpm install` for `prepare-marketplace-instance.ts`; the YunoHost server install | Once per preparation, on the machine that writes the installation folder. YunoHost uses them on the host itself | Prepare on a connected workstation and copy the folder to the host |
| Optional browser services | Font picker, cloud-storage connectors, media embeds and a few public data sources the web app's browser policy allows | Only when someone uses that feature | None; the feature does not work without access. The list is in [`shell-headers.ts`](https://github.com/lolly-tools/lolly-work/blob/main/server/src/api/shell-headers.ts) |
:::

Beyond this list, the server connects out only for features an operator turns on, such
as catalogue sources, delivery destinations and AI providers. Pages in the optional
render worker may also reach public addresses that a tool requests.

**Rate limits on public registries.** Docker Hub, GHCR and ECR Public each limit
anonymous pulls, and ECR Public also limits how much one address can download. Shared
NAT addresses, CI runners and repeated reinstalls reach these limits first. Signing in to
a registry raises its limits; a mirror removes the repeated pulls. For PostgreSQL and
Caddy, pulling by digest returns the same bytes from Docker Hub or ECR Public.

::: details Mirror the ready-made package
Steps 1 to 3 run on a connected machine; the rest run in the installation folder. Take
the placeholder values from that folder's `release.json`: `SERVER_DIGEST` is the digest
in `serverImage`, and likewise for `postgresImage`, `caddyImage` and, when you turn the
worker on, `workerImage`. `SHELL_URL` and `SHELL_SHA256` are `shell.url` and
`shell.sha256`.

1. Verify the server and worker image signatures as in
   [release verification](#release-verification).
2. Copy each image with its whole multi-platform index, so the pinned digest stays
   valid, then check the digest your registry reports. For example, with skopeo:

   ```bash
   skopeo copy --all --preserve-digests \
     docker://ghcr.io/lolly-tools/lolly-work-server@sha256:SERVER_DIGEST \
     docker://registry.example.com/lolly/lolly-work-server:%work{package}
   skopeo inspect --raw docker://registry.example.com/lolly/lolly-work-server:%work{package} \
     | sha256sum
   ```

   The printed hash must equal `SERVER_DIGEST`. Repeat for PostgreSQL, Caddy and the
   worker. A `docker pull` followed by `docker push` can keep only one platform and
   change the digest. If no connected machine can reach your registry, carry the images
   across as an OCI layout folder written and read with the same skopeo flags, then
   repeat the digest check inside.
3. Download the web app archive and check its checksum:

   ```bash
   curl --fail --output shell.tar.gz SHELL_URL
   echo "SHELL_SHA256  shell.tar.gz" | sha256sum --check
   ```

   Serve it from an HTTPS server in your network, at an address that returns the file
   directly, with one path per release. Setup refuses plain HTTP and redirects.
4. In the installation folder, add `compose.override.yaml` beside `compose.yaml`. The
   package's Compose commands read it automatically:

   ```yaml
   services:
     content:
       image: registry.example.com/lolly/lolly-work-server@sha256:SERVER_DIGEST
       environment:
         LW_SHELL_URL: https://mirror.example.com/lolly/%work{package}/shell.tar.gz
     server:
       image: registry.example.com/lolly/lolly-work-server@sha256:SERVER_DIGEST
     db:
       image: registry.example.com/lolly/postgres@sha256:POSTGRES_DIGEST
     caddy:
       image: registry.example.com/lolly/caddy@sha256:CADDY_DIGEST
   ```

   Keep `LW_SHELL_SHA256` unchanged: setup still checks the mirrored archive against
   the release checksum and refuses any other file. If the mirror's certificate comes
   from a private certificate authority, give the `content` service that authority's
   root certificate: add `NODE_EXTRA_CA_CERTS: /etc/lolly/mirror-ca.pem` to its
   `environment` and `./mirror-ca.pem:/etc/lolly/mirror-ca.pem:ro,Z` to its `volumes`
   in the same file.
5. Run `docker compose --project-name lolly-work config --images` and confirm it lists
   only your registry. Then continue with the
   [ready-made package](ready-made-package.md#start-the-instance).
6. Test with outbound access blocked, except for your mirror, certificate authority and
   identity provider: first start, restart, owner and member sign-in, a saved project
   and a checked output. Record the results with the release digests. A mirror alone
   does not qualify an installation.

For each update, mirror the new release's images and archive first. Change the
override's digests and address in the same step as the new `compose.yaml` and
`release.json`: an override left at the old digests keeps running the old release. Keep
the previous release's mirrored images and archive until you no longer need them for
[recovery](operations.md#backup-and-restore).
:::

::: details Certificates without public ACME
On Kubernetes, set `ingress.tls` to a Secret you manage, or point cert-manager at an
internal issuer. Dokploy's proxy has its own certificate settings.

Caddy in the ready-made package asks a public ACME certificate authority, such as
Let's Encrypt, for its certificate. The host name must resolve to the host from the
internet, and the authority must reach it on TCP 80 or 443 at first start and again
before each renewal. A host that loses that access stops renewing, and browsers reject
it once the certificate expires.

To use an internal ACME server instead, add
`./acme-root.pem:/etc/caddy/acme-root.pem:ro,Z` to the `caddy` service's `volumes` in
`compose.override.yaml`, so Caddy trusts that server's root certificate. Then edit the
installation's `Caddyfile`:

```text
{$LOLLY_DOMAIN} {
  tls {
    ca https://acme.example.com/acme/directory
    ca_root /etc/caddy/acme-root.pem
  }
  reverse_proxy server:8787
}
```

To supply your own certificate, mount a folder such as `./certs:/etc/caddy/certs:ro,Z`
the same way and put `tls /etc/caddy/certs/fullchain.pem /etc/caddy/certs/key.pem` in
place of the `tls` block. Caddy does not renew a certificate you supply: replace the
files before they expire and run
`docker compose --project-name lolly-work restart caddy`. With an internal authority,
every person's device must trust its root. An update must keep the edited `Caddyfile`
when you compare the new package files.
:::

::: details Mirrors for Helm, Dokploy and YunoHost
- **Helm.** Set `image.repository` and `image.digest` to your registry, keeping the
  digests from
  [`values-official-release.yaml`](https://github.com/lolly-tools/lolly-work/blob/main/deploy/helm/values-official-release.yaml),
  and do the same for `renderWorker.image` when the worker is on. Add
  `imagePullSecrets` if the registry needs credentials. Copy the verified chart package
  into your own chart repository. The chart downloads no web app and includes no
  database: supply PostgreSQL from your registry, and the verified web app through the
  chart's web app volume or `shell.image`. Kubernetes pulls on any node that lacks an
  image, so keep the registry available while the cluster runs. If admission control
  checks image signatures, copy the signatures too and test that check against your
  registry first.
- **Coolify.** The recipe uses the same images and archive address as the Dokploy
  blueprint; edit them in the service's Source Compose. Coolify's own proxy has its
  certificate settings.
- **Dokploy.** The blueprint uses the same server image, PostgreSQL image and archive
  address, so make the same replacements in its Compose editor. Dokploy's own
  installation and proxy have their own download sources.
- **YunoHost.** The package downloads both archives from `lolli.li`, installs the
  server's dependencies from the npm registry and gets Node.js through YunoHost. It has
  no mirror route, so treat it as an online installation.
:::

### Model files

A public web app archive built with a fixed `VITE_MODELS_BASE` fetches model files directly
from `https://lolli.li`. On a network that cannot reach that address, features that need those
files do not work unless the web app was built with an empty or internal model base.

A fully disconnected installation needs a web app built with its own model address
(`VITE_MODELS_BASE`, see Lolly's
[delivery guide](/info/operate/deploy-delivery.html))
and the model files on that host. An empty base serves them from the instance's own
address; a separate model host must also be allowed by the browser policy. Such a web
app is a different release, with its own checksum, catalogue key pins and acceptance.
The project does not publish or qualify such a bundle yet.

When a web app is built with an empty base, the browser asks the instance for `/models/...`.
Lolly Work answers from the web app folder when
the files are there, and otherwise passes the request to `instance.modelOrigin` (default
`https://lolli.li`, see [configuration](configuration.md)). The browser then talks only to the
instance, and the Lolly Work server talks to the model host. Set `modelOrigin` to `null` when
the web app has its own models or the installation offers none.

<!--i:eti-help-->
## Operation and support

Every package runs one application process, so more nodes or a redundant database do not make the application highly available ([why](deployment.md#one-process-owns-live-collaboration)). The default package has no Chromium worker, so it cannot make files that need a browser.

Restore a backup before each upgrade, and keep the previous server, content and configuration together. [Keep Lolly Work running](operations.md) has the steps.

Lolly Work is free, open-source software under MPL-2.0. The project takes no hosting fee, and you run the hosting. Ask for help in [upstream issues](https://github.com/lolly-tools/lolly-work/issues), which the community answers when it can. Report a vulnerability as `SECURITY.md` in the repository describes.

::: note No support contract or certification
A provider's certification applies only to its own qualified offering, and a listing does
not certify Lolly for regulated workloads.
:::
