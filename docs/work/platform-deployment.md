# Lolly Work on Kubernetes

Install Lolly Work on Kubernetes with its Helm chart, on K3s, RKE2, Rancher or another conformant cluster. Try it with one command first, then [install it for production](#install-for-production) with PostgreSQL and your identity provider.

<!--lb:kubernetes helm rancher k3s-->

<!--i:eti-flask-->
## Try it with one command

```bash
helm install lolly-work lolly-work \
  --repo https://github.com/lolly-tools/lolly-work/releases/download/helm-index \
  --version %work{chart} \
  -f https://raw.githubusercontent.com/lolly-tools/lolly-work/v%work{version}/deploy/helm/values-eval.yaml
```

::: warning For evaluation only
Anyone who reaches this instance can sign in as a sample person with no password. Its signing secrets are public, and a restart deletes everything.
:::

Open it from your computer:

```bash
kubectl rollout status deploy/lolly-work
kubectl port-forward svc/lolly-work 8787:80
```

Go to `http://localhost:8787/admin` and sign in as `owner@eval.example`. You get the admin console, the API and a small demo pack. The Lolly web app at `/` is not included. To try the app, use the [public demo](/info/start/what-lolly-work-does-today.html#try-the-demo).

The pod asks for 100m of CPU and 192 MiB of memory. To remove the evaluation, run `helm uninstall lolly-work`.

::: details Sample people and a check from the terminal
The four sample people are `owner@eval.example`, `admin@eval.example`, `brand@eval.example` and `marketer@eval.example`. Any other address gets `403`.

```bash
curl -s http://localhost:8787/healthz
# {"ok":true,"name":"Lolly Work - evaluation","accessMode":"gated"}

C=$(curl -si 'http://localhost:8787/api/auth/dev?email=owner@eval.example' \
      | grep -i '^set-cookie: lw_session' | sed 's/^[Ss]et-[Cc]ookie: //' | cut -d';' -f1)

curl -s -H "Cookie: $C" http://localhost:8787/api/auth/session
# ..."groups":["owner"],"role":"owner"}}

curl -s -o out.svg -w '%{http_code} %{content_type}\n' -H "Cookie: $C" \
  'http://localhost:8787/render/qr-code.svg?url=https://example.com'
# 200 image/svg+xml
```
:::

::: details Reach the evaluation over the ingress
The evaluation ingress is plain HTTP with an empty host. Browser sign-in needs `instance.baseUrl` to match the address, so add this to the install command:

```bash
  --set config.instance.baseUrl=http://<node-or-lb-ip>
```

::: warning Never point baseUrl at an https address without TLS
A browser drops a `Secure` cookie sent over plain HTTP, so sign-in returns to the sign-in page for ever.
:::
:::

::: warning The evaluation's data does not move
Install production as a separate release with its own values and secrets. Adding `DATABASE_URL` to an evaluation does not copy its projects, and its values file keeps the sample people and public secrets.
:::

<!--i:eti-checklist-->
## Before you start

- **Tools.** `kubectl` and Helm, pointed at the right cluster and namespace.
- **PostgreSQL** 17 or 18 and an [identity provider](enterprise-identity.md).
- **A hostname** with TLS on your ingress.
- **Image digests.** The server and render worker images are public at `ghcr.io/lolly-tools/lolly-work-server` and `lolly-work-render-worker`, for amd64 and arm64. [Release verification](official-installations.md#release-verification) shows how to check a signature and read the digest to pin.
- **One replica.** Lolly Work runs one application replica. Only render workers scale out ([why](deployment.md#one-process-owns-live-collaboration)).

::: details Build the image for your own registry or a disconnected mirror
```bash
docker build -f deploy/compose/Dockerfile -t <registry>/lolly-work-server:%work{version} .
docker push <registry>/lolly-work-server:%work{version}
```

The optional render worker needs a second image, built the same way from
`workers/render/Dockerfile`.
:::

<!--i:eti-package-->
## Install for production

![A production install: people and agents reach the Lolly Work server through your ingress and TLS. The server runs as one writable replica, takes sign-in from your identity provider and keeps records and jobs in PostgreSQL. An S3-compatible object store, render workers and an admission policy for its pods are optional.](/info/diagrams/work-deployment/production-architecture.svg)

**1. Write `instance.json`** with your address, identity provider and first owner:

```json
{
  "deployment": { "mode": "production" },
  "dev": { "enabled": false },
  "instance": {
    "name": "Example Lolly Work",
    "baseUrl": "https://work.example.com",
    "catalogPublicationGeneration": 1
  },
  "idp": {
    "issuer": "https://login.example.com",
    "clientId": "lolly-work",
    "admission": { "emails": ["owner@example.com"], "invitations": true },
    "bootstrapOwners": ["owner@example.com"]
  },
  "rateLimit": { "trustedProxyHops": 1 }
}
```

- **`issuer` and `clientId`** come from your [identity provider](identity-providers.md).
- **`admission`** lists who may sign in. Without it, every account your provider accepts can sign in.
- **`catalogPublicationGeneration`** is needed in production for the demo pack in the image ([why](configuration.md#instance)).

[Configuration](configuration.md) has every other setting.

**2. Write `production-values.yaml`** with your ingress and TLS:

```yaml
ingress:
  enabled: true
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
  hosts:
    - host: work.example.com
      paths: [{ path: /, pathType: Prefix }]
  tls:
    - secretName: lolly-work-tls
      hosts: [work.example.com]
```

**3. Create the Secret and install the chart:**

```bash
helm repo add lolly-work https://github.com/lolly-tools/lolly-work/releases/download/helm-index
helm repo update lolly-work

kubectl create secret generic lolly-work-secrets \
  --from-literal=DATABASE_URL=postgres://... \
  --from-literal=LW_SESSION_SECRET="$(openssl rand -hex 32)" \
  --from-literal=LW_LINK_SECRET="$(openssl rand -hex 32)" \
  --from-literal=LW_IDP_CLIENT_SECRET=...

helm install lolly-work lolly-work/lolly-work --version %work{chart} \
  -f production-values.yaml \
  --set image.repository=ghcr.io/lolly-tools/lolly-work-server --set image.digest=sha256:<digest> \
  --set existingSecret=lolly-work-secrets \
  --set migrate.enabled=true \
  --set-file config=instance.json
```

Leave out `LW_IDP_CLIENT_SECRET` when your provider gave you no client secret. A Job applies the database migrations before the server starts. The chart serves the console at `/admin` and the API. To serve the Lolly web app at `/`, mount a web app and a pack with the [values to know](deployment.md#helm-values-to-know).

::: details What else goes in production-values.yaml
Add image-pull credentials for a private registry, and the pack and web app for a
full workspace. Without a web app, the instance serves only the console and API. The
[small SUSE profile](../deploy/helm/SMALL-SUSE.md) sets bounded resource defaults; it
is not a complete identity, database or content configuration. Provide credentials
through your platform's Secret provisioning, and keep Secret values out of
configuration files and release records.
:::

### Check the installation

```bash
kubectl get pods -l app.kubernetes.io/name=lolly-work        # wait for Running
kubectl logs job/lolly-work-migrate                          # the schema Job must have succeeded
kubectl port-forward svc/lolly-work 8787:80 &                # Service port is 80, container 8787
curl -s http://localhost:8787/healthz                        # your instance.name, accessMode gated
curl -s http://localhost:8787/readyz                         # actual store/deployment readiness
```

::: details Why the port-forward reads 8787:80
`service.port` is `80` and `targetPort` is the container's
`8787`, and `kubectl port-forward` reads the remote number as a **Service** port, so
`8787:8787` fails with `Service lolly-work does not have a service port 8787`.
:::

Sign in through your identity provider at `https://<your-host>/admin`. [The first-owner table](install.md#the-first-owner) shows how the first owner gets access.

::: check Before you accept the instance
Test each of these, then restore an independent backup into a separate target and
repeat them:

- real HTTPS sign-in
- a viewer or editor invitation
- an uploaded asset on another device
- editing and reconnecting
- delegated agent permissions
- the exports you turn on

Backup coverage is in [keep Lolly Work running](operations.md#backup-and-restore).
:::

**Tested on** K3s 1.35 with Helm 4.3: install, repeated upgrades and a rollback. The render worker's sandbox was also measured on RKE2 1.35. An install from Rancher's app catalogue has not been tested yet.

<!--i:eti-download-->
## Install from the chart repository or Rancher

In Rancher, open **Apps > Repositories**, add
`https://github.com/lolly-tools/lolly-work/releases/download/helm-index`, then choose Lolly Work and a version. Review the YAML for TLS, PostgreSQL, identity, owners and the pack and web app volumes.

::: details List versions, check a chart or install from source
```bash
helm search repo lolly-work/lolly-work --versions
helm show chart lolly-work/lolly-work --version %work{chart}
```

Each chart version is a `chart-v*` release on GitHub with a Sigstore bundle, and is listed on [Artifact Hub](https://artifacthub.io/packages/helm/lolly-work/lolly-work). [Check the signature](#check-the-chart-signature) before you install. To install from a source checkout, use its `deploy/helm` directory in place of `lolly-work/lolly-work --version %work{chart}`. [Official installation routes](official-installations.md) covers mirrors.
:::

<!--i:eti-refresh-->
## Upgrade

Owners and admins see a notice in the console when a new release is published.

::: steps
- <!--i:eti-history--> **[Back up](operations.md#backup-and-restore)** Back up PostgreSQL and the asset store, then restore the backup into a separate target. After a release that migrates, going back means restoring that backup.
- <!--i:eti-shield-check--> **[Check the chart](#check-the-chart-signature)** Verify the chart archive with its Sigstore bundle. Optional, and recommended.
- <!--i:eti-refresh--> **[Upgrade](#with-helm)** With Helm, in Rancher or in your Git repository. The migration Job runs before the new pod starts.
- <!--i:eti-badge-check--> **[Check](#check-the-installation)** The migration Job's log and the rollout, then sign-in, a live session and the exports you use.
:::

::: details How the update notice works
The notice is at the top of **Overview** and on **Settings**. It shows the new version and yours, a **Security** badge when the release fixes a vulnerability, a warning when it migrates the database and the upgrade steps for how you installed. An admin can dismiss it for that version.

The server reads this chart repository's `index.yaml` once a day, and when an admin presses **Check now** on **Settings**. The [`updates` settings](configuration.md#updates) turn the check off or point it at a mirror, and [`install.route`](configuration.md#install) chooses which steps the notice shows. The index is not signed, so check the chart's own signature before you upgrade.
:::

### With Helm

```bash
helm repo update lolly-work
helm upgrade lolly-work lolly-work/lolly-work -n <namespace> --version <new> \
  -f production-values.yaml
kubectl -n <namespace> logs job/lolly-work-migrate          # the migrations it applied
kubectl -n <namespace> rollout status deploy/lolly-work
```

Pass the same values file and every `--set` or `--set-file` you installed with. A setting you leave out returns to the chart's default, and `--reuse-values` keeps the old chart's defaults. If you pin `image.digest`, change it to the new release's digest.

People in a live session reconnect once while the pod is replaced.

### Check the chart signature

The publishing workflow signs each chart:

```bash
v=<new>
curl -fsSLO https://github.com/lolly-tools/lolly-work/releases/download/chart-v$v/lolly-work-$v.tgz
curl -fsSLO https://github.com/lolly-tools/lolly-work/releases/download/chart-v$v/lolly-work-$v.tgz.sigstore.json
cosign verify-blob --bundle lolly-work-$v.tgz.sigstore.json \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity https://github.com/lolly-tools/lolly-work/.github/workflows/publish-helm.yml@refs/heads/main \
  lolly-work-$v.tgz
tar -xOzf lolly-work-$v.tgz lolly-work/Chart.yaml | grep -x "version: $v"
```

To install the file you checked, use `./lolly-work-$v.tgz` in place of
`lolly-work/lolly-work --version $v`.

### In Rancher

Open **Apps > Installed Apps**, choose Lolly Work, then **Upgrade** and the new version. Review the YAML before you confirm, including any image pin, then read the migration Job's log.

### With Fleet or Argo CD

Change the chart version in Git and merge. The controller runs the migration Job, then the upgrade.

::: details The Fleet and Argo CD settings
For Fleet, in the `fleet.yaml` that deploys Lolly Work:

```yaml
helm:
  chart: lolly-work
  repo: https://github.com/lolly-tools/lolly-work/releases/download/helm-index
  version: <new>
```

For Argo CD, in the Application:

```yaml
spec:
  source:
    repoURL: https://github.com/lolly-tools/lolly-work/releases/download/helm-index
    chart: lolly-work
    targetRevision: <new>
```

Argo CD runs the chart's migration Job as a `PreSync` hook.
:::

::: details Why Lolly Work does not upgrade itself
The server would need rights over every object the chart owns, including its Secrets. The chart gives the server no Kubernetes API rights, so you run the upgrade.
:::

<!--lb:suse opensuse rancher k3s-->

## Prepare new SLES or openSUSE Leap hosts

For a new host, run a readiness check first. It reads the host and installs nothing. From a source checkout on that host:

```sh
umask 077
sudo python3 -I deploy/suse/host-readiness.py \
  --profile k3s --expect-host lolly-rehearsal > /private/host-readiness.json
```

- **K3s.** The pinned K3s operator path prepares a new UpCloud or Evroc host. It does not adopt an existing instance.
- **RKE2.** Install the host through your Rancher process or the official RKE2 process.
- **Fleet tools.** The [Ansible adapter](https://github.com/lolly-tools/lolly-work/tree/main/deploy/ansible) and [Salt state](https://github.com/lolly-tools/lolly-work/tree/main/deploy/salt) run the same check.

The [platform-team workflow](https://github.com/lolly-tools/lolly-work/blob/main/deploy/suse/PLATFORM-TEAMS.md) covers provider and network review, the K3s install and acceptance. Its [support table](https://github.com/lolly-tools/lolly-work/blob/main/deploy/suse/PLATFORM-TEAMS.md#support-and-remaining-qualification) lists what is automated and what has been tested.

<!--i:eti-globe-->
## Cloud and on-premises choices

The chart runs on any provider's conformant Kubernetes. [UpCloud and Evroc](cloud-deployment.md) have infrastructure modules, and [AWS and MulgaDC Spinifex](aws-compatible.md) have a guide. On another provider, test the host image, network, storage, quotas and a restore yourself.

::: details Rules for every target
- Run the public web app, MCP and CA services in separate namespaces from Lolly Work, with separate credentials.
- Lolly Work keeps live collaboration, jobs and, optionally, uploaded files in PostgreSQL. It does not use Redis.
- K3s and RKE2 have their own containerd and need no Podman runtime. For a small machine without Kubernetes, the [Lolly appliance](aws-compatible.md#lolly-appliance-preview) has a Podman profile. The appliance is a preview, and no appliance image is published.
:::

::: details Image builds, WebAssembly, admission policy and alerts
Release developers who build images with SUSE BCI and Podman should read the
[platform-team builds section](https://github.com/lolly-tools/lolly-work/blob/main/deploy/suse/PLATFORM-TEAMS.md#developers-build-and-release-with-suse-images)
and the [application update guide](https://github.com/lolly-tools/lolly-work/blob/main/deploy/helm/APP-UPDATES.md).
Optional WebAssembly policy and worker tracks are in
[WebAssembly and Kubewarden choices](wasm-deployment.md); neither adds a requirement
to a private install. A cluster that enforces admission policy with Kubewarden can
apply the [policy set for Lolly Work's pods](admission-policy.md), and a cluster with
Prometheus can install the [suggested alerts and dashboard](metrics.md).
:::
