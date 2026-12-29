# Run Lolly Work

Run Lolly Work on Kubernetes, one Linux server, a cloud account or YunoHost. [Deploy](/info/operate.html) lists what each one needs.

::: steps
- <!--i:eti-package--> **[Install](/info/operate.html#pick-what-you-have)** Pick the host you have and follow its guide.
- <!--i:eti-user-check--> **[Set up](customer-setup.md)** The first owner signs in and checks the instance in the console.
- <!--i:eti-lock--> **[Connect your identity provider](enterprise-identity.md)** Optional: single sign-on, SCIM and sign-out.
- <!--i:eti-history--> **[Back up](operations.md#backup-and-restore)** Restore one backup before you invite people.
:::

![The Overview page of the admin console](shots/overview-dashboard.svg)

To look first, open the [public demo](/info/start/what-lolly-work-does-today.html#try-the-demo) or run [one Helm command](platform-deployment.md#try-it-with-one-command).

<!--i:eti-monitor-->
## What runs where

| System | What you can run |
|---|---|
| Linux | Every install path |
| macOS | The [local demo](install.md#macos), or Linux containers through Docker Desktop |
| Windows 11 | The Linux steps inside [WSL 2](install.md#windows), or Docker Desktop with Linux containers |
| Windows Server | Your existing Kubernetes platform or a Linux virtual machine |

The Lolly desktop installers (`.dmg`, `.exe`, `.deb` and `.rpm`) are the app people use. The server ships as source code and Linux container images.

The web app needs HTTPS, or `localhost` while testing, and [a browser with WebGPU](/info/start/supported-environments.html).

::: details Downloads for %work{version}
The [Lolly Work release page](https://github.com/lolly-tools/lolly-work/releases/tag/v%work{version})
has the published files, source, image digests, checksums and test results.

| Package | Use it for |
|---|---|
| **Helm chart** %work{chart}: `deploy/helm` in the source code, and the published chart | Lolly Work %work{version} on an existing Kubernetes platform |
| **Lolly Work server image**: `ghcr.io/lolly-tools/lolly-work-server:%work{version}` | Kubernetes and Compose; Linux `amd64` and `arm64` manifests |
| **Optional render worker**: `ghcr.io/lolly-tools/lolly-work-render-worker:%work{version}` | Browser-based server rendering; configure its authenticated HTTPS transport separately |
| **Source code** on the Lolly Work release page | Node and systemd installs, local evaluation, deployment recipes and custom image builds |
| **[Lolly Work for YunoHost](https://github.com/lolly-tools/lolly-work_ynh)** | The complete server with host accounts; follow the package's version notes |
| **[Lolly web app archive](https://lolli.li/lolly-web-%work{package}-ynh1.tar.gz)** %work{package} | The browser app that the ready-made package and the YunoHost package download. On its own, the archive is a static web app |

Keep the server, worker and web app on the same release, and pin image digests in production. The digests are in `release-source-images.json` on the release page.

**Check the web app archive.** Its SHA-256 checksum is `shell.sha256` in [`release.json`](https://github.com/lolly-tools/lolly-work/blob/main/deploy/marketplaces/release.json). The installers check it for you.

```bash
sha256sum lolly-web-%work{package}-ynh1.tar.gz        # Linux or WSL
shasum -a 256 lolly-web-%work{package}-ynh1.tar.gz    # macOS
```

```powershell
Get-FileHash .\lolly-web-%work{package}-ynh1.tar.gz -Algorithm SHA256
```

[Official installation routes](official-installations.md#release-verification) shows how to check image signatures.
:::

<!--lb:yunohost-->

## YunoHost: choose Lolly Work

On YunoHost, install `lolly-work_ynh` from the [Lolly Work package](https://github.com/lolly-tools/lolly-work_ynh). It includes the server, the web app, PostgreSQL and sign-in with your YunoHost accounts. [Section 7 of the install guide](install.md#7-yunohost) has the steps.

::: warning Do not upgrade the static package in place
The static `lolly_ynh` package served only the web app and gets no further releases. Lolly Work is a different app, so do not point `lolly_ynh` at a `lolly-work_ynh` address. Install Lolly Work beside it, on its own domain.
:::
