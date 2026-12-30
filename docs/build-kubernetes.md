# Lolly web app on Kubernetes

Install the Lolly web app on Kubernetes with one Helm command and a signed image. For sign-in and shared projects, install [Lolly Work on Kubernetes](/info/work-platform-deployment.html).

<!--lb:kubernetes helm rancher k3s-->

You need `kubectl` and Helm, pointed at your cluster. Get the chart, then install:

```bash
git clone --branch v%web{version} --depth 1 https://github.com/lolly-tools/lolly.git
cd lolly
helm upgrade --install lolly ./deploy/helm -n lolly --create-namespace
kubectl -n lolly rollout status deploy/lolly-web
kubectl port-forward -n lolly svc/lolly-web 8080:80
```

Open `http://localhost:8080/`. The chart installs the %web{version} image. It uses core Kubernetes objects, so it runs on Rancher, RKE2, K3s and other conformant clusters.

**For production**, in four steps:

::: steps
- <!--i:eti-package--> **[Pick an image](#use-the-published-images)** A signed release image, or your own.
- <!--i:eti-download--> **[Install the chart](#install-the-chart)** Pinned by digest, from a checkout.
- <!--i:eti-lock--> **[Add TLS](#tls-with-cert-manager)** cert-manager issues the Ingress certificate.
- <!--i:eti-refresh--> **[Update](#update-the-application)** Move to a tested digest with `helm upgrade`.
:::

<!--i:eti-package-->
## Use the published images

The project publishes signed `linux/amd64` images at `ghcr.io/lolly-tools/`, tagged with the release version:

| Image | What it runs |
|---|---|
| `lolly-web` | The web app, on <!--l:nginx-->nginx |
| `lolly-mcp` | The MCP server, for SVG, data and PNG renders without a browser |
| `lolly-mcp-browser` | The MCP server with Chromium, for the browser formats |
| `lolly-ca` | The Content Credentials identity service |
| `lolly-penpot` | The Penpot pass-through |

They include [Lolly Demo](/info/lolly-demo.html), the design system on lolly.tools. Check the signature of your release with [cosign](https://docs.sigstore.dev/cosign/system_config/installation/):

```bash
cosign verify ghcr.io/lolly-tools/lolly-web:%web{version} \
  --certificate-identity https://github.com/lolly-tools/lolly/.github/workflows/release-images.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

The answer has the image's digest in `docker-manifest-digest`. Use that digest when you install the chart.

The [published images guide](https://github.com/lolly-tools/lolly/blob/main/deploy/docker/README.md#published-images) covers mirrors and attestations.

[Build your own image](#build-your-own-image) for another design system, signing key or base image.

<!--i:eti-download-->
## Install the chart

The chart is in `deploy/helm/`. It has no hosted chart repository, so install from a checkout. Pin the web image by digest:

```bash
helm upgrade --install lolly ./deploy/helm -n lolly --create-namespace \
  --set web.image.digest=sha256:<digest>
```

For an image you built, also set `web.image.repository`. A private registry needs a pull secret in `imagePullSecrets`.

To publish on your own hostname with a certificate from [cert-manager](#tls-with-cert-manager), save this as `web-values.yaml`:

```yaml
web:
  image:
    digest: sha256:<digest>
  ingress:
    enabled: true
    annotations:
      cert-manager.io/cluster-issuer: letsencrypt-prod
    hosts:
      - host: lolly.example.com
        paths: [{ path: /, pathType: Prefix }]
    tls:
      - secretName: lolly-web-tls
        hosts: [lolly.example.com]
```

Then install with that file:

```bash
helm upgrade --install lolly ./deploy/helm -n lolly --create-namespace -f web-values.yaml
```

Helm then prints the addresses, the components that are on and any missing secret.

### Check the installation

```bash
kubectl -n lolly rollout status deploy/lolly-web
curl -s -o /dev/null -w '%{http_code}\n' https://lolly.example.com/healthz   # 200
```

Then open the app and make a file. [Check the site](/info/deployment.html#check-the-site) has the header checks.

### What the chart deploys

The web app: two replicas behind a ClusterIP service with `/healthz` probes, and an ingress you turn on with a hostname. The server has no state, because each person's work is in their browser. `mcp` and `ca` are off by default.

::: details Security defaults on every pod
- runs as non-root under `RuntimeDefault` seccomp, with all capabilities dropped and no privilege escalation;
- no SELinux or AppArmor setting of its own, so the node's policy applies. Run SELinux nodes, such as SLES 16 or openSUSE Leap 16, where you can: the browser sandbox profile below leaves SELinux on. Lolly Work's render worker has an opt-in AppArmor profile for nodes that still run AppArmor ([admission policy](/info/work-admission-policy.html));
- a read-only root filesystem, with writable `emptyDir` volumes only where nginx needs them;
- no ServiceAccount token mounted, because none of the components talk to the Kubernetes API;
- soft pod anti-affinity, which spreads replicas without blocking a single-node cluster;
- an optional NetworkPolicy, off by default, that limits ingress to each component's port.
:::

::: details The values you are most likely to change
```yaml
web:
  enabled: true
  replicaCount: 2
  image:
    repository: ghcr.io/lolly-tools/lolly-web   # or your registry
    tag: ""                                     # empty means the chart's appVersion
  service:
    port: 80
    targetPort: 8080        # what nginx-unprivileged listens on
  ingress:
    enabled: false
    hosts:
      - host: lolly.example.com
        paths: [{ path: /, pathType: Prefix }]

imagePullSecrets: []        # for a private registry
```

Read `values.yaml` before a production install. Its `mcp` and `ca` sections list what each service needs.
:::

::: details The chart's files
```
deploy/helm/
├── Chart.yaml
├── values.yaml               ← the one file you edit
├── values.schema.json
├── README.md
├── profiles/
│   ├── lean.yaml             small-cluster resource profile
│   └── sovereign/            separate single-node chart (see its README)
└── templates/
    ├── _helpers.tpl          names, labels, image references
    ├── _ca-managed.tpl       checks for the managed CA mode
    ├── web-deployment.yaml   the web app (on by default)
    ├── web-service.yaml
    ├── mcp-deployment.yaml   MCP server (opt-in)
    ├── mcp-service.yaml
    ├── ca-deployment.yaml    credential authority (opt-in)
    ├── ca-service.yaml
    ├── ca-secret.yaml        chart-managed secret only
    ├── ca-vault-networkpolicy.yaml  managed CA mode only
    ├── ingress.yaml          one Ingress per enabled component
    ├── networkpolicy.yaml    off by default
    ├── serviceaccount.yaml
    └── NOTES.txt
```
:::

<!--i:eti-sliders-->
## Turn on MCP or CA

Both are off by default.

::: details MCP server, for AI agents
**MCP** (`--set mcp.enabled=true`) offers the tool catalog to AI agents over Streamable HTTP on port 8790. Its brand content is fixed when its image is built, exactly like the web image. The default `lolly-mcp` image ships no Chromium: SVG, data and resvg PNG work without a browser, and browser-tier formats are refused. For PNG, JPEG, PDF and video through Chromium, set `mcp.image.repository=ghcr.io/lolly-tools/lolly-mcp-browser` and point it at your web app with `--set mcp.webBase=https://lolly.example.com`. Liveness is a TCP socket check; readiness polls `/readyz`, which turns 503 while the server drains. The optional private result files (`mcp.privateFiles.enabled`) are kept in one process and expire on restart, so that mode needs `mcp.replicaCount: 1`.
:::

::: details CA service, for signing certificates
**CA** (`--set ca.enabled=true`) issues short-lived certificates for on-device C2PA signing on port 8787, under `/api/ca`. Set `ca.config.allowedOrigins` to your web host, or enrolment tokens are rejected. It has two issuer modes:

- **The default, `ca.config.issuerMode: legacy-root`,** needs a root key and certificate, made once with `node services/ca/scripts/gen-root.mjs`, plus a service secret (`openssl rand -hex 32`). Fill in `ca.secrets` and let the chart create the Secret, or, the production choice, set `ca.existingSecret` to one your platform's secret store manages and leave `ca.secrets` empty. The chart does not render a CA with a missing root.
- **The managed mode, `ca.config.issuerMode: vault-pki`,** issues from a Vault PKI mount configured under `ca.config.managed`. The root key stays in Vault, the chart refuses root key or certificate values and a NetworkPolicy limits the CA's egress to the peers you list. With Vault's Kubernetes sign-in, the CA pod is the one exception to the no-token rule: it gets a ten-minute service-account token whose audience is Vault.
:::

<!--i:eti-hammer-->
## Build your own image

`deploy/docker/web.Dockerfile` packages a frontend that was already compiled and signed. The image build runs no compiler and never receives a private key.

::: figure build-kubernetes-signed-image
From a reviewed commit to running pods.
:::

The signed frontend comes from the reusable `release-frontend.yml` workflow, or your own equivalent: a protected job signs the source catalog, a separate job compiles with only the public pin and a second protected job signs the output catalog and a receipt binding the source commit, content profile, public key and every file. The [signed image guide](https://github.com/lolly-tools/lolly/blob/main/deploy/docker/README.md) covers key custody, the jobs and the release gate.

::: warning Keep private keys out of the image build
Never put a private key in an image build argument, context or BuildKit mount.
:::

Package an approved frontend directory with its reviewed source commit and public pin. The **build context must be the repository root**:

```bash
docker buildx build --load --no-cache-filter verify -f deploy/docker/web.Dockerfile \
  --build-context "release-frontend=/approved/frontend" \
  --build-arg "LOLLY_RELEASE_SOURCE=<reviewed-commit-sha>" \
  --build-arg LOLLY_PROFILE=lolly-start \
  --build-arg "VITE_CATALOG_PUBLIC_KEY_JWK=$VITE_CATALOG_PUBLIC_KEY_JWK" \
  -t <your-registry>/lolly-web:<release> .
docker push <your-registry>/lolly-web:<release>
```

::: details What the image build checks
The Dockerfile has two stages:

- **verify:** `node:26-bookworm`, pinned by digest, with no network. It checks the WebGPU release gate, then verifies the receipt, every file, the signed catalog and the delivery configuration against the source commit, profile and public pin you supplied. A changed, extra, missing or symbolic-link file, or a different source, profile or key, fails the build. `--no-cache-filter verify` repeats these checks on every build.
- **runtime:** `ghcr.io/nginx/nginx-unprivileged`, also pinned by digest, running as uid 101 on port **8080**. The verified frontend goes to `/usr/share/nginx/html`, `deploy/docker/nginx.conf` becomes `conf.d/default.conf`, and `security-headers.conf` and the delivery header files go into `/etc/nginx/`.

The content profile (`lolly-demo`, `lolly-start` or `suse` with the private pack mounted at compile time) is fixed when the frontend is compiled and signed. `--build-arg LOLLY_PROFILE` must set the same profile, and the verify stage refuses another. Nothing is read at serve time, which is why the chart mounts no pack, configuration or secret for the web app; changing brand means a new signed frontend, a new image and a rolled deployment. Model files are the exception: the image ships none, and an optional read-only volume at `/usr/share/nginx/html/models` serves them (the published images guide gives its layout).

`mcp.Dockerfile`, `mcp-browser.Dockerfile`, `ca.Dockerfile` and `penpot.Dockerfile` also build from the repository root and run their entry point on Node as the non-root `node` user: MCP, CA and Penpot on a digest-pinned `node:26-alpine`, and the browser MCP image on `node:26-bookworm-slim` with a lockfile-scoped Chromium. Build them only if you turn those components on and do not use the published images.
:::

### What the nginx config already handles

`deploy/docker/nginx.conf` sets the routes, caching, MIME types and security headers the app needs. Edit that file rather than writing a new one.

::: details How the nginx configuration answers each path
- **Two servers.** The public server listens on port 8080 and proxies to an internal static server on `127.0.0.1:8081`, setting the content ETag that browsers revalidate against.
- **Real files, then the app.** The internal server serves `/usr/share/nginx/html`. `/info/`, `/t/`, `/view/`, `/tools/` and `/catalog/` serve real files and return 404 when one is missing. `/api/`, `/live/` and `/tool/` return 404, because separate services own them. Everything else tries the file, its `.html` twin and a directory index before falling back to `index.html`.
- **Headers on every location.** Each location includes `/etc/nginx/security-headers.conf`, which sends the security headers and the cache policy. The policy comes from `delivery-maps.conf`, generated by `scripts/build-delivery.ts` and keyed on status and path: `no-cache` for `sw.js`, long `immutable` caching for hashed `/_app/` files and other content-hashed paths, and revalidation for other successful responses.

::: warning Keep the include when you add a location
nginx drops inherited `add_header` lines inside any location that declares its own, so repeat the `include` in each one.
:::

The file also has an unauthenticated `/healthz` for the chart's probes, explicit `types` for `.wasm`, `.avif` and `.webmanifest`, read-only CORS for `/models/` and the short clean-route aliases (`/d`, `/v`, `/a`, `/start`, `/batch` and the rest) that mirror the other shipped web server configurations.
:::

::: details Use a SUSE nginx base image
The runtime stage uses the upstream unprivileged nginx image so a plain `docker build` works with no registry credentials. To use a curated SUSE base instead, replace that one `FROM` line and leave the `COPY` lines alone. Two free and paid sources exist:

- <!--l:suse-->**SUSE BCI**, free with no login: `FROM registry.suse.com/suse/nginx:<tag>`, with a current tag. Its default document root is `/srv/www/htdocs/`, but the shipped `nginx.conf` sets `root` explicitly, which wins whatever the base's default.
- **The [SUSE Application Collection](https://apps.rancher.io)**, a curated, signed, continuously rebuilt catalog of images and Helm charts based on SUSE Linux Enterprise Base Container Images: `FROM dp.apps.rancher.io/containers/nginx:<tag>`, with the current tag from its nginx page.

Check two things against whichever base you pick. The frontend must be copied where the `root` directive points, or change the directive. And the server listens on 8080 because non-root nginx cannot bind below 1024; if your base runs as root and you switch to 80, change `web.service.targetPort` in the chart to match.
:::

::: details Pull from the SUSE Application Collection
The Collection's OCI registry is `dp.apps.rancher.io` (images under `/containers/<name>`, charts under `/charts/<name>`); `apps.rancher.io` is the catalog where you create credentials, and `docs.apps.rancher.io` has its documentation. Pulls are never anonymous. You need a SUSE Customer Center account (`scc.suse.com`), then a personal **access token** (Settings, Access tokens) or an organisation **service account** (Settings, Service accounts).

The free tier limits pulls, and its terms differ between personal tokens and service accounts, so unattended in-cluster pulls may need a paid organisation subscription. The terms can change; check the current ones on `apps.rancher.io`. If a subscription is not an option, use the free SUSE BCI image above.

A user account logs in with its username and an access token; a service account uses its own username and a secret, never your account password:

```bash
helm registry login dp.apps.rancher.io -u <username-or-sa-username> -p <access-token-or-sa-secret>
docker login        dp.apps.rancher.io -u <username-or-sa-username> -p <access-token-or-sa-secret>
```

For in-cluster pulls, create a pull secret and name it in the chart's `imagePullSecrets` (`--set 'imagePullSecrets[0].name=application-collection'`):

```bash
kubectl create secret docker-registry application-collection \
  --docker-server=dp.apps.rancher.io \
  --docker-username=<username-or-sa-username> \
  --docker-password=<access-token-or-sa-secret> \
  -n lolly
```

The Collection has charts for stateful services such as redis, postgresql, prometheus and cert-manager, but neither a generic static web server chart nor a Lolly chart: nginx is there as an image only. For the current registry paths, tags, chart versions and value keys, see the [Application Collection docs](https://docs.apps.rancher.io) and run `helm show values oci://dp.apps.rancher.io/charts/<chart>` before relying on any default.
:::

<!--i:eti-lock-->
## TLS with cert-manager

cert-manager issues the certificate for the Ingress. Install it from wherever your platform takes charts. For the Application Collection's chart, first create the namespace `cert-manager` and [the same pull secret](#build-your-own-image) in that namespace:

```bash
helm install cert-manager oci://dp.apps.rancher.io/charts/cert-manager \
  -n cert-manager \
  --set crds.enabled=true \
  --set 'global.imagePullSecrets={application-collection}'
```

Then add a [`ClusterIssuer`](https://cert-manager.io/docs/configuration/acme/) named `letsencrypt-prod`, and use the `annotations` and `tls` values from [`web-values.yaml`](#install-the-chart). `mcp` and `ca` take the same `ingress` keys under their own sections. Every Application Collection chart accepts the same `global.imagePullSecrets` setting.

<!--i:eti-gauge-->
## Small clusters: the lean profile

`deploy/helm/profiles/lean.yaml` runs one pod per component with bounded CPU and memory. With all three components on, requests total 100 millicores and 224 MiB of memory. Give the profile before your own values file:

```bash
helm upgrade --install lolly ./deploy/helm -n lolly \
  -f deploy/helm/profiles/lean.yaml -f web-values.yaml
```

::: details Limits, storage and shared capacity
Pin each component's `image.digest` to the complete Lolly image you publish; it replaces the tag. Top-level `imagePullSecrets` reaches all three services. `tmp.sizeLimit` bounds each service's temporary volume and `web.cache.sizeLimit` bounds nginx's cache, and the profile sets container `ephemeral-storage` budgets too.

Requests also total 224 MiB of ephemeral disk. Cluster services, ingress, image caches, browser workloads and external dependencies need capacity of their own. These are scheduling reservations, not a measured traffic limit or a high-availability claim.

K3s and RKE2 can share qualified node capacity between services. Cloud worker nodes may still be VMs, and containers do not remove their compute charges. The [Lolly Work SUSE deployment runbook](https://github.com/lolly-tools/lolly-work/blob/main/deploy/suse/README.md) covers operating-system support, resource profiles, UpCloud and Evroc storage drivers and Longhorn. Durable PostgreSQL storage and independently tested backups have a different lifecycle from reproducible shell and pack copies.
:::

::: details Base images and dependencies for a K3s or RKE2 platform
Prefer `registry.suse.com` BCI bases and [Application Collection](https://apps.rancher.io) dependencies when their versions meet the release requirements. Build Lolly into the chosen base and test each architecture; a Node or nginx base alone does not contain the application. The optional Lolly Work BCI Node 24 Dockerfile is a candidate with its own build and boot checks. The public web, MCP and CA images keep their existing bases until another variant is qualified.

Following the Collection's Penpot dependency model, Lolly Work can use a separately managed Collection PostgreSQL 18 release once it passes schema, version-compatibility and backup-and-restore checks. Its durable jobs already use PostgreSQL, so this adds no Redis requirement. A Redis TCP endpoint also cannot replace the public services' current REST admission adapter without an integration change.

The original public chart does not install Lolly Work, its relay, Penpot or model hosting. Qualify every existing API route, authentication, shared editing, recovery and capacity before a public or private production cutover.
:::

<!--i:eti-shield-check-->
## One node, public and private routes: the sovereign profile

The [sovereign profile](https://github.com/lolly-tools/lolly/blob/main/deploy/helm/profiles/sovereign/README.md) is a separate chart for one node. It runs the public web app, MCP, the CA and the Penpot adapter behind one Caddy edge, beside an existing Lolly Work service. Without Kubernetes, the [public VM recipe](https://github.com/lolly-tools/lolly/blob/main/deploy/docker/public-vm.md) gives the same public routes.

::: details How the sovereign profile is arranged
The edge has separate public and private host configuration. Private sign-in, API, catalog, admin and collaboration routes reach the Lolly Work service, and private `/live/*` reaches its own relay. The profile does not replace Lolly Work, its database, worker or relay, and it mounts no private content in public pods.

Both recipes include documentation and discovery routes, 404s for reserved paths, MIME and cache policy, model HEAD and Range requests, MCP and OAuth, CA, Penpot streaming, image fetch and live editing. Models come from a verified release mounted read-only in the web container; the [model release guide](https://github.com/lolly-tools/lolly/blob/main/deploy/models-host/README.md) has the commands.

On UpCloud or Evroc, choose the storage driver or existing volume and test node boot and routing. Keep Traefik and ServiceLB off for this profile: one non-root Caddy binds host ports 80 and 443 in its own edge namespace, with a constrained admission exception. Application namespaces keep restricted Pod Security. Provider and host firewalls must deny public access to Kubernetes, the kubelet, the database and VXLAN. Measure the actual edge-to-Service peer before you set proxy trust, because an outgoing source-address setting does not prove the observed peer.
:::

::: details Certificates, capacity and what to qualify
The default certificate mode uses Caddy's automatic ACME issuance and renewal with a persistent edge volume. Before DNS changes, use the file-certificate mode with a trusted internal CA or a pinned certificate, and test with candidate-address requests. After the domain cutover, qualify provider callbacks and ACME renewal.

The profile starts at 352 MiB of memory requests and 1600 MiB of memory limits for the public services plus the edge. Lolly Work, PostgreSQL 18, the worker, the private relay and cluster overhead need separate capacity. These are starting bounds and single-process ownership, not a high-availability or load result.

The original chart and this chart keep separate defaults. The sovereign profile needs qualified image digests, distinct MCP and CA Secrets, measured exact proxy peers, reviewed admission and an existing model volume. It keeps the current durable REST rate limiter and CA email adapters until replacements are qualified. Before publishing, run real HTTPS routes, signed-catalog verification, admission refusal, cookie and authorisation custody, shared editing and invited-agent checks; schema validation alone does not qualify a cloud cutover.
:::

<!--i:eti-box-->
## Browser exports and the Chromium sandbox

For PDF, JPEG and video exports from the MCP server, `mcp-browser.Dockerfile` and `browser.values.yaml` add Chromium with a bounded queue and larger resource budgets.

::: details Set up and test the browser image
Set the exact public HTTPS web base and qualify sandbox startup and real exports. Keep the deployment's reviewed anonymous or bearer policy. Turning the browser on never grants access to private Lolly Work files or workspace documents.

The optional [namespace sandbox profile](https://github.com/lolly-tools/lolly/blob/main/deploy/docker/seccomp/README.md) keeps Chromium's own sandbox on under the container's dropped capabilities. Install and verify its exact hash on the chosen node first, then opt MCP into its Localhost seccomp profile; the other services keep `RuntimeDefault`. Qualify the namespace and seccomp diagnostics and real SVG, PNG and PDF exports after each browser or runtime change. The chart neither installs a host profile nor substitutes a sandbox bypass.
:::

<!--i:eti-refresh-->
## Update the application

For a normal update, keep the cluster, database, Secrets, storage and hostname in place. Build and qualify the affected image from an exact reviewed commit, then promote its tested digest with `helm upgrade`. Keep the previous release's hashed files available for tabs that are already open (see [Delivery deployment](/info/deploy-delivery.html#build-and-retain-actual-files)).

::: details Update Lolly Work beside the web app
For Lolly Work, use its [application update operator](https://github.com/lolly-tools/lolly-work/blob/main/deploy/helm/APP-UPDATES.md) to review an image-only update against the exact existing Deployment. Its guarded version 2 can update chosen application and copy-init images together without changing storage or configuration. A private instance with a separately mounted shell, tool pack and engine pin needs compatible versions of all of them; updating the Lolly Work server image alone does not update its interface. Check collaboration after promotion.
:::
