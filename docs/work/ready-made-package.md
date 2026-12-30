# Install the ready-made package

Install Lolly Work on one Linux server with Docker Compose. The package has the server, PostgreSQL, the matching web app and automatic HTTPS, and people sign in with an email and password.

You need a Linux server with 6 GB of free disk, and a domain that points to the server.

::: steps
- <!--i:eti-checklist--> **[Prepare the server](#prepare-the-server)** Install Docker and open the web ports.
- <!--i:eti-folder-plus--> **[Write the folder](#write-the-installation-folder)** One command on your computer, then copy the folder across.
- <!--i:eti-package--> **[Start the instance](#start-the-instance)** `docker compose up`, then check the address.
- <!--i:eti-user-check--> **[Sign in](#sign-in-as-the-first-owner)** The owner opens a one-time link and sets a password.
:::

The package installs Lolly Work %work{package}. On [Dokploy](#dokploy) or [Coolify](#coolify), import a recipe instead.

<!--i:eti-checklist-->
## Prepare the server

Open TCP 80 and TCP and UDP 443. Keep every other port private, and SSH open to your administrators only.

On Ubuntu 24.04, install and start Docker:

```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2 ca-certificates
sudo systemctl enable --now docker
sudo docker compose version
```

Use an account allowed to run Docker, or add `sudo` to later Docker commands. On openSUSE, follow the [openSUSE host preparation](../deploy/vm/README.md). UpCloud has an [infrastructure module](cloud-deployment.md).

::: details If the first download hangs, check the MTU
Some clouds run machines on a network with an MTU below 1500. Docker's bridges default to 1500, so a large download inside a container stalls. Check the main interface with `ip link`. When its MTU is lower, give Docker the same value before the first start, in `/etc/docker/daemon.json`:

```json
{ "mtu": 1450, "default-network-opts": { "bridge": { "com.docker.network.driver.mtu": "1450" } } }
```

Use your interface's value in place of 1450, then run `sudo systemctl restart docker`.
The first key covers Docker's default bridge and the second covers the network
Compose creates for the instance.
:::

<!--i:eti-folder-plus-->
## Write the installation folder

Your computer needs Git, Node 24 and pnpm, as in [Install Lolly Work, section 1](install.md#1-try-it-on-your-computer). Choose the owner's email:

```bash
git clone --branch v%work{version} --depth 1 https://github.com/lolly-tools/lolly-work.git
cd lolly-work
pnpm install --frozen-lockfile
node scripts/prepare-marketplace-instance.ts \
  --out ../my-lolly-work \
  --domain work.example.com \
  --owner owner@example.com
```

The folder has `compose.yaml`, a `Caddyfile`, the release record and an `.env` file with new secrets.

- Copy it to a private folder on the server and keep the `.env` permissions, for example with `scp -rp ../my-lolly-work you@work.example.com:lolly-work`. A reboot can clear `/tmp`.
- Keep the folder name and the Compose project name from now on.

::: warning Never write a new `.env` over an installed instance
The installed `.env` has the secrets your instance uses. Keep that file.
:::

::: details Use single sign-on from the start
Register an OIDC client with the callback `https://YOUR_DOMAIN/api/auth/callback`, then add
`--auth oidc --issuer HTTPS_ISSUER --client REGISTERED_CLIENT_ID` to the command.
The provider must verify the owner's email. If the client needs a secret, put
`LW_IDP_CLIENT_SECRET` in your environment, never in the command.
:::

<!--i:eti-package-->
## Start the instance

On the server, from the installation folder:

```bash
docker compose --project-name lolly-work up -d
docker compose --project-name lolly-work ps
curl --fail https://work.example.com/healthz
```

The server works when `/healthz` answers `"ok":true`. The first start downloads a web app archive of about 800 MB, checks its checksum and unpacks it, which can take several minutes. Caddy gets the HTTPS certificate once DNS points to the server.

<!--i:eti-user-check-->
## Sign in as the first owner

From the same folder, make the owner's setup link:

```bash
docker compose --project-name lolly-work exec server \
  node scripts/password-link.ts --email owner@example.com
```

Send the link to the owner privately. It works once and expires after seven days. The owner sets a password, then signs in at `https://work.example.com/admin`.

Invite everyone else from **People** ([how to invite](invitations.md)).

**Tested on** Ubuntu 24.04 (amd64) at UpCloud with 1.1.1 on 16 October 2026, and Debian 13 on MulgaDC Spinifex with 1.1.3 on 29 October 2026. For 1.3.0, automated tests install the package and restore its database on amd64 and arm64.

<!--i:eti-badge-check-->
## Accept the instance

Check these before anyone stores work.

::: details The seven checks
- <!--i:usercheck--> **Owner.** Open `/admin`, sign in and confirm the owner role in **Customer setup**.
- <!--i:monitor--> **The web app.** Sign in at the instance's address and check that the gallery lists the tools.
- <!--i:folder--> **A project.** Create and save a project, then reload the page and open the project again.
- <!--i:people--> **A member.** Invite a second member and check a sample output.
- <!--i:lock--> **Privacy.** Confirm a request that is not signed in cannot fetch the gated catalogue or a private project.
- <!--i:clock--> **A restart.** Restart Lolly Work and check the saved content and both people again.
- <!--i:document--> **A record.** Write down the architecture, source and digests, host and network facts and the results.
:::

<!--i:eti-sliders-->
## What the defaults are

- The server renders SVG and PNG. There is no Chromium worker, so tools with scripts do not render on the server.
- Telemetry, guest links and nearby discovery are off.
- Models load from `lolli.li` when someone uses a model feature, so the package needs internet access.
- The domain and identity values in `.env` set up the first start only. After that, change settings in the console.

<!--i:eti-grid-->
## Dokploy

Use the [upstream blueprint and import instructions](../deploy/dokploy/README.md).
Before deploying, set the real domain and owner in the imported environment.

- Built-in sign-in is the default. Issue the owner's setup link in Dokploy's server
  terminal with `node scripts/password-link.ts --email OWNER_EMAIL`.
- For single sign-on, set `LOLLY_AUTH_MODE=oidc` and the OIDC issuer and client, plus
  its secret if it needs one.
- Keep the generated database, session, link and credential secrets.

Dokploy supplies HTTPS and routing. The template is not in Dokploy's catalogue yet, and it has not been run on a live Dokploy. Do the [seven checks](#accept-the-instance) before you rely on the instance.

<!--i:eti-layers-->
## Coolify

Use the [project-owned Compose recipe](../deploy/coolify/README.md): in Coolify, add a
**Docker Compose Empty** resource and paste `deploy/coolify/lolly-work/docker-compose.yml`.

- Set the `server` component's domain to your HTTPS address and set
  `LOLLY_OWNER_EMAIL`. The recipe derives `LOLLY_DOMAIN` from that domain.
- Built-in sign-in is the default. Issue the owner's setup link in the `server`
  component's terminal with `node scripts/password-link.ts --email OWNER_EMAIL`. For
  single sign-on, set `LOLLY_AUTH_MODE=oidc` and the OIDC issuer and client.
- Coolify generates the database, session, link and credential secrets and keeps them
  across deployments. Keep them.

Coolify's proxy supplies HTTPS, routing and WebSockets. To update, copy the new image pins and release values into the service's Source Compose and redeploy. Do not create a second service.

This recipe has not been run on a live Coolify, and it is not in Coolify's one-click catalogue.

<!--i:eti-history-->
## Back up, restore and update

From the installation folder, back up the database, the settings and the signing keys. Use new file names for each backup:

```bash
umask 077
set -o noclobber
docker compose --project-name lolly-work exec -T db \
  pg_dump -U lolly -d lollywork --format=custom --no-owner --no-privileges > work-backup.dump
docker compose --project-name lolly-work run --rm --no-deps --user 1000:1000 content \
  tar -czf - -C / keys state > work-state.tar.gz
sha256sum work-backup.dump work-state.tar.gz > work-backup.sha256
sha256sum work-backup.dump | cut -d ' ' -f1 > work-backup.dump.sha256
```

Copy those files, the checksums and `.env` to encrypted storage away from the server.

**Prove the backup.** Restore the dump into a new, empty database on another machine with PostgreSQL 17 client tools. [`postgres-backup.sh`](../deploy/vm/postgres-backup.sh) does this and refuses a database that already has data. Then sign in there as an owner and as a member.

**Update**, after a backup that you have restored once:

1. Write a new folder from the new release, and compare its Compose and release files with the installed ones.
2. Keep the existing `.env`, Compose project name and the `pgdata`, `state` and `keys`
   volumes, and keep the previous content.
3. Replace the package files, pull the pinned images and run `up -d` with the same
   project name.
4. Repeat the [seven checks](#accept-the-instance). Keep the previous release's files.

A PostgreSQL major version change needs its own migration.

::: warning Never run `down --volumes` on an installed instance
It deletes the database, the settings and the keys. An older image does not reverse database changes.
:::

General backup coverage is in
[keep Lolly Work running](operations.md#backup-and-restore).
