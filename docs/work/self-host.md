# Run Lolly Work

Lolly works on its own, on each person's device. Lolly Work is the server you add
when a team needs to share: one sign-in, shared projects with live editing, a
governed asset library, approvals and exports made on the server. You run it on
infrastructure you control.

Pick the path that matches what you have today. Each card opens the page with the
commands.

::: figure work-self-host-chooser
One question decides most of the choice: will other people use this instance? Trials need no database. Team installs all finish with the same three steps.
:::

<!--i:eti-map-pin-->
## The paths in brief

- **Trying it on a cluster?** The [cluster evaluation](platform-deployment.md#evaluate-on-a-cluster)
  is one Helm command, with sample people and memory storage.
- **Have a Kubernetes platform?** [Install on Kubernetes](platform-deployment.md)
  with the Helm chart, your own PostgreSQL and your identity provider.
- **Just looking?** Open the public demo at [lolly.work](https://lolly.work). Sign
  in with one click as a sample admin, brand lead, marketer or contractor. Browse
  the console at `/admin` or render a tool from a plain link such as
  `/render/qr-code.svg?url=https://example.com`. It keeps everything in memory and
  forgets it when it restarts. The demo runs on UpCloud in Frankfurt, on openSUSE
  Leap and K3s, in an isolated namespace; its people, assets and room activity are
  sample data.
- **Trying it on your computer?** The [local demo](install.md#1-try-it-on-your-computer)
  runs from source on Node 24 in about two minutes.
- **One Linux server for a small team?** The [ready-made package](ready-made-package.md)
  brings Lolly Work, PostgreSQL, the matching web app and automatic HTTPS, with email and
  password sign-in. If you would rather write your own configuration, run
  [Compose from source](install.md#5-container-compose) or
  [Node and systemd](install.md#6-bare-metal-systemd).
- **Already run YunoHost?** [Install the Lolly Work app](install.md#7-yunohost)
  and sign in with your YunoHost accounts.
- **Starting from bare VMs on UpCloud or Evroc?** The
  [cloud modules](cloud-deployment.md) create the machine; then follow one of the
  server paths above.

Every team install ends the same way. The first owner signs in,
[Customer setup](customer-setup.md) checks the configuration and you download a
checked sample. After that, connect your
[identity provider](enterprise-identity.md) if you use one, and read
[Keep Lolly Work running](operations.md) before you invite people.

<!--i:eti-monitor-->
## What runs where

The server ships as source code and Linux container images. The Lolly desktop
`.dmg`, `.exe`, `.deb` and `.rpm` packages install the app people use, not a Lolly Work
server.

- **Linux** runs every path.
- **macOS** runs the local demo from source, or Linux containers through Docker
  Desktop. See the [macOS steps](install.md#macos).
- **Windows 11** runs the Linux steps inside WSL 2, or Docker Desktop with Linux
  containers. See the [Windows steps](install.md#windows). On Windows Server, use
  your existing Kubernetes platform or a Linux VM.

The Lolly web app that Lolly Work can serve at `/` needs a secure address (HTTPS, or
`localhost` while testing) and a browser with WebGPU. See
[supported environments](/info/start/supported-environments.html).

::: details Downloads for %work{version}
The [Lolly Work release page](https://github.com/lolly-tools/lolly-work/releases/tag/v%work{version})
has the published files, exact source, image digests, checksums and qualification
results. Treat a release target as ready only when its file is published there and
its checks are recorded.

| Package | Use it for |
|---|---|
| **Helm chart** %work{chart}: `deploy/helm` in the source code, and the published chart | Lolly Work %work{version} on an existing Kubernetes platform. The chart carries the release version; 1.1.3 is its first publication |
| **Lolly Work server image**: `ghcr.io/lolly-tools/lolly-work-server:%work{version}` | Kubernetes and Compose; Linux `amd64` and `arm64` manifests |
| **Optional render worker**: `ghcr.io/lolly-tools/lolly-work-render-worker:%work{version}` | Browser-based server rendering; configure its authenticated HTTPS transport separately |
| **Source code** on the Lolly Work release page | Node and systemd installs, local evaluation, deployment recipes and custom image builds |
| **[Lolly Work for YunoHost](https://github.com/lolly-tools/lolly-work_ynh)** | The complete server with host accounts; follow the package's version notes |
| **[Lolly web app archive](https://lolli.li/lolly-web-%work{version}-ynh1.tar.gz)** | The browser app archive built for a Lolly Work installation (verify on the release page or YunoHost manifest which version archive is published). Served by Lolly Work %work{version}, the app takes the installation's catalogue key and shows its tools. On its own, this archive is a static web app |

The Lolly Work YunoHost archive is an input to the YunoHost installer. It leaves out the
demo pack and the deployment recipes, so use the source download for a manual
Node or Compose install. YunoHost fetches both the Lolly Work archive and the matching
web archive, and checks them against the checksums in its package manifest.

Keep the server, worker and web app on the same release. For production, select
the immutable image digests recorded in the release rather than `latest`. An
`arm64` image does not mean every ARM device is qualified; the release results
list the tested architectures.

**Check a downloaded file.** Download `SHA256SUMS` from the same Lolly Work release, then
compare the line for your file:

```bash
# Linux or WSL
sha256sum lolly-web-%work{version}-ynh1.tar.gz
# macOS
shasum -a 256 lolly-web-%work{version}-ynh1.tar.gz
```

PowerShell can check the file before you copy it to your server:

```powershell
Get-FileHash .\lolly-web-%work{version}-ynh1.tar.gz -Algorithm SHA256
```

The file name and the whole hash must match. Archive checksums cover the
downloaded files; for container images, the keyless signatures and the release's
source and image record do that job, as
[official installation routes](official-installations.md#release-verification)
explains.
:::

<!--lb:yunohost-->

## YunoHost: choose Lolly Work

From 1.2.0 there is one Lolly package for YunoHost:
**`lolly-tools/lolly-work_ynh`**, which is Lolly Work. It includes the Lolly web app, a
PostgreSQL database, shared projects, sign-in with your host accounts, roles and the
Lolly Work console. [Install Lolly Work, section 7](install.md#7-yunohost) has the
steps.

::: note Already run the static package?
The static `lolly-tools/lolly_ynh` package, which served only the Lolly app, is
discontinued and gets no further releases. A guide for replacing a static install
with Lolly Work on the same domain, with the app kept open to visitors, is coming.
Until that guide is published, do not upgrade `lolly_ynh` in place with a
`lolly-work_ynh` package address.
:::

Which package versions have passed their checks is recorded in
[official installation routes](official-installations.md).
