# Run Lolly Work on UpCloud or Evroc

Create a server for Lolly Work on UpCloud or Evroc with OpenTofu or Terraform, then install Lolly Work on the new machine. For Kubernetes on either cloud, use the [Helm chart](platform-deployment.md).

::: steps
- <!--i:eti-clipboard--> **[Check the plan](#check-the-plan)** Validate the module on your computer. No cloud account is needed.
- <!--i:eti-monitor--> **Create the server** Follow the [UpCloud](../deploy/upcloud/README.md) or [Evroc](../deploy/evroc/README.md) runbook.
- <!--i:eti-package--> **[Install Lolly Work](ready-made-package.md)** The ready-made package needs Docker and a domain.
- <!--i:eti-badge-check--> **[Check before production](production-readiness.md)** Sign-in, a reboot, capacity and a restore.
:::

**Tested on** UpCloud with Ubuntu 24.04 (amd64) and Lolly Work 1.1.1, on 16 October 2026. That machine was made through UpCloud's API, so the infrastructure module has not created a tested server yet. **Evroc:** the module passes its configuration tests and has not created a machine yet.

<!--i:eti-clipboard-->
## Check the plan

From a checkout of the [Lolly Work repository](https://github.com/lolly-tools/lolly-work):

```sh
tofu -chdir=deploy/upcloud init -backend=false -input=false -lockfile=readonly
tofu -chdir=deploy/upcloud validate
tofu -chdir=deploy/upcloud test
```

For Evroc, use `deploy/evroc`. `terraform` works in place of `tofu`. These commands check the configuration only, so a passing test does not prove that an image, a region or a quota is available.

<!--i:eti-package-->
## What the modules give you

The modules create a virtual machine, a disk, a public address and a firewall. They do not create a database or move an existing instance.

::: details What each part still needs from you
| Part | Included | You supply and test |
|---|---|---|
| UpCloud machine and firewall | A module pinned to the provider version | An image, a zone and a plan, then a boot |
| Evroc machine, disk, address and security group | The official provider, pinned | An image and SSH user, a project and a region, then a boot |
| Lolly Work | Compose files, openSUSE setup and a signed web app mount | Instance settings, owner sign-in and shared editing |
| PostgreSQL | A connection to a database you run, or an optional Compose database | A restore and independent backups |
| Render worker | An image built in the repository | A document render through your web address |
:::

On Kubernetes, [Lolly Work on Kubernetes](platform-deployment.md) covers K3s and RKE2, and the
[SUSE deployment runbook](../deploy/suse/README.md) covers provider storage and Longhorn.

<!--i:eti-table-->
## How the two providers differ

| | UpCloud | Evroc |
|---|---|---|
| Authentication | Provider environment, such as `UPCLOUD_TOKEN` | Existing SDK login configuration or a service-account environment |
| Operating-system image | An explicit template UUID; the existing bootstrap kit is UpCloud-specific | An explicit disk image; the project inventory and cloud-init must be qualified |
| Host preparation | The existing openSUSE provisioning kit | The same kit, only for a qualified openSUSE image; another OS needs equivalent preparation |
| Public network | One public IPv4 interface; cloud firewall | A separate public IPv4 plus a dual-stack VM; a custom security group only |
| SSH | Key-only image account and administrator address ranges | Complete non-root, key-only user data and administrator address ranges; no broad default SSH group |
| Root disk | 80 GB by default, encrypted storage flag, protected VM | 80 GB by default, protected disk, VM and address; no encryption field in the provider schema |
| Database | Managed PostgreSQL is available; a local database is opt-in | A reviewed outside PostgreSQL or the opt-in local database; no managed product assumed |
| Object storage | Test bucket access and recovery | Test bucket access and recovery against Evroc's S3 feature list |
| Lolly Work release | The [VM runbook](../deploy/vm/README.md) | The same runbook |

The openSUSE `provision.sh` does not support Ubuntu, so read the runbook before you choose an image.

Keep public and private services apart. The public CA, MCP and Penpot containers need no Lolly Work secrets, and public addresses must not serve private packs or uploads.

<!--i:eti-url-->
## Custom instance domain

The [VM kit's custom-domain procedure](../deploy/vm/README.md#custom-instance-domains)
takes the host name from a validated HTTPS `instance.baseUrl`. Both providers use the
same generated Caddy configuration and application release. A custom domain gets only
the redirect aliases you ask for, and the smoke check can test a configured non-Google
sign-in provider and its callback. The managed worker's `LOLLY_WEB_BASE` is set in the
private environment and must match that address before the worker starts.

The openSUSE kit keeps its existing compatible paths, and its pack builder still selects
the SUSE profile by default, so point it at your own pack. With another operating
system, brand or extra Compose files, use the matching host preparation and the complete
list of release files. Generating a host name does not register an OIDC client or move
DNS. Keep real image, SSH, reboot, owner sign-in, shared editing and export checks as the
acceptance gates.

<!--i:eti-folder-move-->
## Move a PostgreSQL database

[UpCloud's managed database service](https://upcloud.com/global/products/managed-databases/)
offers PostgreSQL with backups. On Evroc, use an outside service or the local option.

**The local option** is `deploy/vm/postgres.compose.yml`. It keeps PostgreSQL inside the
Compose network in a named volume, publishes no port and waits for readiness before
the server starts. It is not part of the default deployment. Its password must be safe
in a URL, because the connection URL is built from the password. Generate a random hexadecimal
password and store it as `LW_LOCAL_PG_PASSWORD` in the existing private `.env`, keeping
every other secret.

**Before a migration**, use PostgreSQL client tools at least as new as the source server.
Keep credentials in a mode-0600 libpq service and password file, never in a command
argument. For example, `~/.pg_service.conf` can define `lolly-source` and `lolly-target`
with host, port, database, user and TLS mode, and `PGPASSFILE` points at the separate
password file; PostgreSQL documents the
[password-file permissions](https://www.postgresql.org/docs/17/libpq-pgpass.html).

The move, in order:

::: timeline
- <!--i:database--> **Rehearse first.** Run the whole move against a separate database before the real one.
- <!--i:download--> **Dump.** The helper writes a custom-format dump and a matching SHA-256 file, both owner-only.
- <!--i:check--> **Check the dump.** `verify` reads the dump back, so you know the file is sound.
- <!--i:pause--> **Stop the writers.** For the final dump, stop the server and every other writer, and wait for the collaboration drain.
- <!--i:upload--> **Restore into an empty target.** The helper refuses a database that already has user schemas or objects.
- <!--i:layers--> **Migrate the target.** Run migrations against the restored database.
- <!--i:people--> **Accept.** Check people, projects, assets, sources, agents, audit and exports on the target.
- <!--i:lock--> **Keep the source.** Leave the original database in place until acceptance and a rollback rehearsal pass.
:::

```sh
PGSERVICE=lolly-source deploy/vm/postgres-backup.sh backup /private/backups/lolly.dump
deploy/vm/postgres-backup.sh verify /private/backups/lolly.dump
PGSERVICE=lolly-target deploy/vm/postgres-backup.sh restore /private/backups/lolly.dump \
  --confirm-database lollywork
```

The helper refuses an existing destination file and removes unfinished temporary files
after a failed dump. Restore checks the name of the database it is actually connected
to, restores in one transaction and never drops anything. The database name may contain letters, digits, underscores or hyphens.
The checksum detects corruption, so store the archive and checksum together in
protected, independent storage. This is a logical database backup, not a backup of the
host or of outside object storage. See PostgreSQL's
[dump](https://www.postgresql.org/docs/17/app-pgdump.html) and
[restore](https://www.postgresql.org/docs/17/app-pgrestore.html) documentation.

::: details Restoring into the local Compose database
Stage the override and `postgres-backup.sh` beside the existing base Compose file, then
start **only** the database, keeping the project's existing Compose name:

```sh
docker compose -f docker-compose.yml -f postgres.compose.yml up -d db
```

Keep the server on its existing database during the rehearsal. To restore, copy the
checked archive and checksum into the database container's temporary folder and run the
same helper with the container's client tools. Use the same complete Compose file list
and project name in every command:

```sh
docker compose -f docker-compose.yml -f postgres.compose.yml cp /private/backups/lolly.dump db:/tmp/lolly.dump
docker compose -f docker-compose.yml -f postgres.compose.yml cp /private/backups/lolly.dump.sha256 db:/tmp/lolly.dump.sha256
docker compose -f docker-compose.yml -f postgres.compose.yml exec -T db bash -c \
  'export PGHOST=127.0.0.1 PGDATABASE="$POSTGRES_DB" PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD"; bash -s -- restore /tmp/lolly.dump --confirm-database "$POSTGRES_DB"' \
  < postgres-backup.sh
```

The password stays inside the database container. Remove the temporary archive copies
after you record the result, and keep the independent backup.

Add the override to the complete Compose file list only for the reviewed server cutover.
Later deployments must use that same file list; the existing `push.sh` base-only path
does not manage this optional database. Keep the render and relay overlays in place.
:::

::: warning Never open a public PostgreSQL port for the helper
For managed PostgreSQL, use its reviewed TLS connection or a temporary tunnel you
control.
:::

**Accepting the target** means checking owners and project memberships, session
revisions, uploaded asset bytes on another device, sealed source credentials,
Brandfolder queries, agent grants and activity, audit continuity and real exports.

::: warning Rolling back after writes resume
After writes resume on the target, rolling back means reconciling those writes:
changing the URL alone would throw them away.
:::

Alongside the dump, keep `instance.json`, the governance export, the signing keys, the
session, link and credential-sealing secrets, the exact application and web app
versions, source settings and independently kept audit heads. With the default `pg`
asset driver the database includes uploaded asset bytes; with `s3`, back up the bucket
and its versions separately. See [backup and restore](operations.md#backup-and-restore).

<!--i:eti-info-->
## What your instance serves at /info

A Lolly Work instance that serves the web app also serves this documentation at `/info/`, with no sign-in. The pages keep their `https://lolly.tools` canonical addresses, so search engines do not list your copy as a second site.

::: details What to check before accepting a release
HEAD returns the same public headers and file size as GET, without the body. The root
`/robots.txt` uses the release's `robots-lolly-tools.txt`, and `/sitemap.xml` redirects to
`/info/sitemap.xml`, served as XML. The documentation keeps its canonical
`https://lolly.tools` addresses, search index and sitemap, so mirroring it does not
create a second canonical site or publish your own documentation.

The public documentation at `/info/` needs no sign-in. Private catalogs, uploads, projects,
admin APIs and render routes stay members-only on a governed instance. Robots instructions
are only hints: sign-in and route policy enforce the private boundary.

At the candidate address, check unauthenticated GET and HEAD. Confirm that `/info/` and
`/docs/operate/deployment` return the documentation, with titles and canonical links,
rather than the app. Check the root robots file, the sitemap redirect and its XML content
type, empty HEAD bodies, 404 answers for missing documents and refusals for private API
and catalog routes. The server's own HTTP tests exercise these boundaries.
:::

<!--i:eti-gauge-->
## Capacity and recovery

Leave disk space for the current web app, the previous release, database growth and temporary files. Measure memory with the render worker and live editing running before you add a local database to a small machine.

Monitor `/healthz` often, and collect [`/metrics`](metrics.md) with its token.

Before moving asset bytes to object storage, compare the provider's feature list with
the asset driver and your backup needs. Evroc documents its
[S3 compatibility](https://docs.evroc.com/products/storage/object-storage/s3compat.html),
including the features it lacks. Prove private reads, original-byte hashes, version
recovery, retention, CORS and Range and HEAD behaviour on a throwaway bucket before you
change asset or archive addresses.

::: warning Keep one backup outside the cloud
A backup inside the same cloud is not independent of that cloud account or region.
:::
