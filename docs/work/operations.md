# Keep Lolly Work running

Upgrade Lolly Work, back it up, rotate its secrets and watch its health. Take a backup and check for pending migrations before every upgrade.

<!--i:eti-refresh-->
## Upgrades

::: timeline
- <!--i:checklist--> **Check what is pending.** Run `pnpm run migrate:status`, and keep the release you run now.
- <!--i:database--> **Back up, then test the backup.** Restore a fresh backup into a separate target.
- <!--i:layers--> **Migrate the database.** Do this first if the release has a migration.
- <!--i:upload--> **Roll out the release.** Record the same image digest in your Helm or GitOps values.
- <!--i:check--> **Check that it is ready.** `/readyz` must answer 200.
- <!--i:people--> **Try what people use.** Sign in, rejoin a live session and export a file.
- <!--i:hash--> **Check the audit chain.** Run `lw audit head`.
:::

::: warning If an update fails
Look at what is running now, then make a new fix or roll the application back. Do not replay the old plan, and do not restore an older database over new data.
:::

::: details Which route to use for each kind of change
| Change | Route |
|---|---|
| Application image only | [Guarded app-only update](https://github.com/lolly-tools/lolly-work/blob/main/deploy/helm/APP-UPDATES.md) for Helm. It never runs a database migration |
| Database schema | A backup, a review of the migration, then the Helm migration Job before the new version starts |
| Web app only | [Shell deployment workflow](shell-deployment-workflow.md) |
| Pack, engine or instance configuration | A release of its own. A new application image does not replace mounted files |
| Database, storage, DNS, cluster or host | Your own migration plan with a tested restore |
| YunoHost package | The package's upgrade and backup steps, with a check of any custom configuration |
| Ready-made package | Its [update steps](ready-made-package.md#back-up-restore-and-update) |
:::

::: details Who applies migrations
Without `DATABASE_URL`, everything is kept in memory and is lost when the process stops. Use that for evaluation only. With PostgreSQL, these commands apply the files in `migrations/`:

```bash
pnpm run migrate            # apply pending migrations
pnpm run migrate:status     # exit 1 if anything is pending
lw migrate [--check]        # the same, run where the database can be reached
```

- **Helm:** set `migrate.enabled=true`. One Job applies the migrations before new pods start. The application makes no schema changes (`LW_AUTO_MIGRATE=false`) and refuses to start while a migration is pending.
- **One node, local or Compose:** leave `LW_AUTO_MIGRATE` unset. The server applies migrations when it starts.

An owner can also read the pending list from `GET /api/v1/system/migrations`. The [1.1.2 release notes](release-1-1-2.md#migrations) cover migrations 0072 to 0076. Scoped uploads and [file references](api.md#file-references) stay off until you set `policy.uploads.enabled`, which adds a second storage budget.
:::

::: details Collaboration ownership and replacement
[One process](deployment.md#one-process-owns-live-collaboration) runs all live sessions, so an upgrade stops the old pod before the new one starts (`Recreate`, with 60 seconds to finish). People reconnect once. Saved edits are safe, and edits not yet saved wait in each person's app.

Keep the session and link secrets the same across restarts. The render cache starts empty after an upgrade.
:::

::: details The web app at /
If you serve the web app (`instance.shellDir`), update it with the server. In every access mode except `open`, the server refuses to start without a web app that can apply your sign-in and policy. `LW_ALLOW_STALE_SHELL=1` changes this to a warning. Use it only for a short time.
:::

::: details The catalogue key
A release of Lolly accepts only a catalogue signed by Lolly's publisher. Lolly Work signs each person's catalogue with this instance's own key, `LW_CATALOG_SIGNING_KEY`, and the web app reads the public half from `GET /api/v1/catalog/public-key`.

- **In a browser,** the web app uses the key only from its own address, from Lolly 1.1.3. For an older one, build it with this instance's public key.
- **In the desktop and mobile apps,** the person accepts the key when they connect to the instance, from Lolly 1.2.2. If the key changes later, they connect again.
- **If the key is not set,** the route answers 404 and the web app refuses the catalogue. If the key cannot be loaded, the route answers 503 and the server log has the reason.
- **Offline,** the app checks its saved catalogue against the saved key.
- **Use an address that you alone run.** If a proxy sends `/api/` to somebody else's service, they could offer their own key.
:::

<!--i:eti-history-->
## Backup and restore

Restore a Lolly Work backup into a separate, empty target. Take the database, files, configuration and keys from the same moment.

| Back up | Notes |
|---|---|
| PostgreSQL | a dump or point-in-time recovery, with its checksum and release version |
| Files | already in the database with `blobs.driver: "pg"`. With S3, back up the bucket separately |
| Configuration | `instance.json` and the output of `lw export` |
| Keys and secrets | protected copies, kept apart from the configuration |
| Pack, web app and engine | the exact release, with anything you could not build again |

To restore:

::: steps
- <!--i:eti-download--> **Restore the data.** Put back the database and files, then check their checksums.
- <!--i:eti-package--> **Restore the release.** Apply the same version, configuration, keys, pack and web app.
- <!--i:eti-link--> **Reconnect.** Check sign-in callbacks and asset sources. Stored source passwords need the original `LW_CREDENTIAL_SECRET`.
- <!--i:eti-badge-check--> **Test.** Sign in as an owner and as an editor, open shared files, rejoin a live session and export.
:::

::: details Before you rely on a backup
- A finished upload or a green Kubernetes Job is not a tested restore. Record what each restore covered and how long the restore took.
- Keep a copy away from the host, with the key that decrypts the copy.
- The optional [encrypted PostgreSQL backup](https://github.com/lolly-tools/lolly-work/blob/main/deploy/suse/POSTGRESQL-BACKUPS.md) starts suspended. Test a download, a decryption and a restore before you turn on its schedule, and check its size limit against your database.
- YunoHost's backup includes the app, its data and the database. See [official installation routes](official-installations.md#yunohost-package-checks).
- The server prints the audit head to its log at startup and every hour. Collect the log on another system, and keep a copy of the head with the backup. See [audit](audit.md).
- Files that stay in an outside asset source are not in your backup.
- Restoring onto a new host needs its own test.
:::

<!--i:eti-lock-->
## Secret rotation

Make each secret with `openssl rand -hex 32` and keep it in your platform's secret store.

| Secret | What a change does |
|---|---|
| `LW_SESSION_SECRET` | everybody signs in again, unless you keep the old value |
| `LW_LINK_SECRET` | share and embed links stop, unless you keep the old value |
| `LW_CREDENTIAL_SECRET` | stored source passwords cannot be read. Enter them again |
| `LW_METRICS_TOKEN` | update your scraper |
| `LW_RENDER_WORKER_SECRET` | change the server and the worker together |
| `LW_C2PA_SIGNING_KEY` | new files use the new identity. Old files can still be checked |
| `LW_CATALOG_SIGNING_KEY` | restart. A web app takes the new key at its next catalogue sync, and connected apps [connect again](#the-catalogue-key) |

**To keep the old value,** set `LW_SESSION_SECRET_PREVIOUS` or `LW_LINK_SECRET_PREVIOUS` with the new secret. For sessions, also run `lw audit retire-key` once while both are set. Remove the old value when the longest session or link has ended. Embed links last 90 days by default.

::: warning Change every host before any takes traffic
This includes each replica and any rollback deployment that uses the same database.
:::

::: details When the old value is gone
Some platforms never show a stored secret again, so you cannot set `_PREVIOUS`.

- **`LW_SESSION_SECRET`:** everyone signs in again, and guest links stop working. Older audit rows fail their check until you run `lw audit retire-key --reason "…"`, or `node scripts/audit-retire-key.ts --reason "…"` in the server container.
  - Before the change, record the head with `node scripts/audit-head.ts --json` and pass it as `--expect-head <seq>:<hash>`.
  - Run the command after every host has the new value and you have signed in once.
  - [Audit](audit.md#rotating-the-session-secret) explains what the command checks.
- **`LW_LINK_SECRET`:** every share and embed link stops working. Issue again the ones you need.
:::

<!--i:eti-gauge-->
## Monitoring

- `GET /healthz` answers while the process runs.
- `GET /readyz` answers 200 when the database, catalog and setup are ready, or 503 with the reason.
- `GET /metrics` is for Prometheus. Set `LW_METRICS_TOKEN` to read it from another host.

Set an alert on these first. [Metrics and alerts](metrics.md) has the full list, suggested alert rules and a Grafana dashboard.

| Alert when | Gauge |
|---|---|
| the audit chain is broken. Look at this at once | `lw_audit_chain_intact` is `0` |
| an asset source stops syncing | `lw_provider_last_error` is `1` |
| a source password ends in 14 days | `lw_provider_credential_expiry_days` |
| files in PostgreSQL reach 10 GiB | `lw_blob_stored_bytes` |
| the audit log is not reaching your SIEM | `lw_siem_lag` grows |

::: details More gauges, CDN traffic and model downloads
| Alert when | Gauge |
|---|---|
| a source suddenly has fewer assets | `lw_provider_assets` |
| the limiter nears `rateLimit.maxBuckets` | `lw_rate_limit_buckets` |
| memory climbs on a busy render day | `lw_process_resident_memory_bytes` |
| reads from PostgreSQL near 100 GiB in 30 days | `lw_blob_read_bytes_total` |
| your flag service fails, so people get Lolly Work's own flag settings | `lw_ofrep_evaluation_errors_total` |

- `lw_origin_bytes_total{class}` shows how much traffic a CDN could take. Only the public classes can go through a CDN.
- The Helm chart's ServiceMonitor needs `metricsToken`.
- A request for `/models/...` that the web app cannot answer goes to `instance.modelOrigin`, which is `https://lolli.li` by default. Set it to `null` or to your own mirror if outbound traffic is restricted.
:::

::: details Rate limiting
Limits per address cover sign-in, telemetry, links, the automation API and brand pages. Other paths have no limit here. Behind a proxy, set `rateLimit.trustedProxyHops` to the number of proxies you run. A wrong number counts everybody as one client, or lets a false header avoid the limit. See [configuration](configuration.md#ratelimit).
:::

::: details Console headers
The console loads everything from its own address. Its Content Security Policy blocks framing, script evaluation and inline scripts, except two that are allowed by hash. Inline styles are allowed. It also sends `nosniff`, `no-referrer` and `X-Frame-Options: DENY`.
:::

<!--i:eti-layers-->
## Blob growth and version retention

Every version of a library file is kept, so storage grows each time somebody replaces one. For example, 200 pictures of 8 MiB replaced four times a year add about 6 GiB a year.

- **Keep fewer versions.** Set `policy.catalog.versionKeep` to the number to keep for each asset. `0`, the default, keeps all of them.
- **Delete one version** with `lw catalog version-rm <assetId> <n>`.

The current version and assets [on hold](catalog.md#holds) are never deleted.

::: details When a lower number takes effect
Old versions are removed the next time an asset gets a new version, oldest first. The setting does not go back over assets that do not change.
:::

::: details Blob offload trigger
With `blobs.driver: "pg"`, files are kept in PostgreSQL. Plan a move to object storage when one of these is reached:

| Figure | Threshold | Metric |
|---|---|---|
| Stored in PostgreSQL | 10 GiB | `lw_blob_stored_bytes{driver="pg"}` |
| Read from PostgreSQL in a calendar month (UTC) | 100 GiB | `lw_blob_read_bytes_total{driver="pg"}` |

Admins and owners then see a banner in the console. With [notifications](#notifications) on, they also get one email for each threshold in a month, and the webhook gets `blob.offload.threshold`. The thresholds are provisional. The `s3` driver has no such alert and reports no stored total.

**Do not switch `blobs.driver` on a live instance.** Existing files are not copied, and there is no tool to move them yet.
:::

<!--i:eti-mail-->
## Notifications

People always get messages in the console's inbox. Add a [`notify`](configuration.md#notify) block to send email through your own relay, or JSON to your own webhook.

![Broadcast messages: announcements and notices targeted by group, shell and engine version](shots/broadcast-messages.svg)

::: details What is sent, and to whom
| Moment | Email goes to | Webhook event |
|---|---|---|
| Approval requested | the people who can approve, never the requester | `approval.requested` |
| Approval decided | the requester | `approval.decided` |
| Submission enters review | the reviewers | `submission.queued` |
| Submission decided | the submitter | `submission.decided` |
| Broadcast message sent | nobody | `message.sent` |
| Storage threshold reached | admins and owners | `blob.offload.threshold` |

Webhooks have an `x-lolly-timestamp` header and `x-lolly-signature: sha256=<hmac(timestamp.body)>`, keyed by `LW_WEBHOOK_SECRET`. Check both, and refuse old timestamps. A failed send is tried once more, then counted in `lw_notify_total{outcome="failed"}`. It never blocks the person's request.
:::

::: details SIEM forwarding
Set [`siem.url`](configuration.md#siem) to send the audit log to Splunk, Sentinel or another collector in signed batches. Check the signature in the same way as for webhooks.

Watch `lw_siem_lag`, the number of events not yet confirmed. If the receiver stops, the number grows and nothing is lost. On function hosting, poll `GET /api/v1/audit` with a service token instead.
:::

<!--i:eti-monitor-->
## Connecting apps to this instance

People connect the desktop or mobile app themselves. [Use Lolly at your organisation](/info/start/organisation.html) has their steps. In a browser, they open the instance's own address.

- **By address.** In the app, open **Settings > Workspace**, enter the workspace address and choose **Connect**.
- **By file.** Send people a signed `.lolly` instance pack. Opening the pack connects the app and installs your brand.

::: details Host a signed instance pack
Make the pack with `build-instance-pack.ts` from the open-source repository, with this instance's address. An owner then uploads the pack with `lw instance pack <file.lolly>`, or in the console under **Monitoring > Connected apps**. You can also mount a pack at startup with `instance.connectPack`. An uploaded pack comes first.

People download the pack from `/connect/pack.lolly`. Members must sign in, unless the instance is `open`. A pack for another address is refused. An app built with a pinned key refuses a pack without the right signature.
:::

::: details Network needs and what an app sends
- The desktop and mobile apps need no CORS setting. Browser users need the web app and the API at the same address.
- The person signs in through the system browser and approves a code.
- Live sessions use a ticket from `POST /api/v1/collab/sessions/:id/socket-ticket`. It lasts 30 seconds and works once, for one room.
- Each request has an `X-Lolly-Client` header with the app, its version, the engine version and the platform. While the person is signed in, it also has an install id, so the app appears under **Connected apps**. There is no background reporting.
- Renaming or forgetting an app there changes only the list.
:::

::: details Enrolment, and leaving
While a person is signed in, your policy applies and shared work is stored on the server.

- **The person leaves** with **Leave** in **Settings > Workspace**. This removes the organisation's brand, tools, catalog and install id. Personal work stays.
- **You disable the account,** and its live sessions end at the next request.

There is no remote wipe. Files that people already exported keep their Content Credentials.
:::

<!--i:eti-trash-->
## Retention and erasure

[`policy.retention`](configuration.md#telemetry-activity-and-retention) sets how long telemetry, audit rows, deleted documents and finished render files are kept. `0` keeps everything. The server applies the policy when it starts and once a day. On function hosting, schedule `lw retention run`. [Data lifecycle](data-lifecycle.md#deleted-documents) lists what is removed.

To erase an account, look first, then erase:

```bash
lw users erase-preview <id>
lw users erase <id>
```

::: details What an erasure does
The account's identity row is removed and its telemetry no longer points to the person. If something blocks the erasure, neither changes. The answer `409 ERASE_UPLOADS_REMAIN` means an upload is still running, so run the command again.

This does not prove that a whole erasure request is complete. [Account data controls](account-lifecycle.md) and [data lifecycle](data-lifecycle.md) list what stays.
:::

<!--i:eti-shield-check-->
## Pre-store scan hook for submissions

Lolly Work has no virus scanner. Connect your own, and every submitted file is checked before it is stored.

```json
{
  "submit": {
    "scanHook": {
      "kind": "exec",
      "target": "/usr/bin/clamdscan",
      "args": ["--no-summary", "-"],
      "timeoutMs": 10000,
      "onError": "reject"
    }
  }
}
```

A refused file is never stored.

::: details Scanner types, outages and the audit record
- **`exec`** sends the file on standard input. Exit code `0` is clean, and anything else is a refusal. The printed text is the reason.
- **`http`** posts the file with an `x-lolly-submit-sha256` header. A 2xx answer is clean, and anything else is a refusal.
- **`onError`** covers a scanner that does not answer. `reject`, the default, refuses the file. `allow` lets the file in.

The audit log has each result under `catalog.submit`, with `scan` set to `clean`, `unavailable` (let in during an outage) or `absent` (no scanner set). Only operators can see this [setting](configuration.md#submit).
:::

<!--i:eti-upload-->
## OpenTelemetry export

Send traces, metrics and logs to your own collector. Nothing is sent until you set an endpoint. Use the collector's HTTP port, usually 4318.

```yaml
otel:                  # Helm values
  enabled: true
  endpoint: http://otel-collector.observability.svc:4318
  headersSecret: { name: otlp-auth, key: headers }   # only if the backend needs an API key
```

Without Helm, set `OTEL_EXPORTER_OTLP_ENDPOINT` in the server's environment.

<a id="variables-work-reads"></a>

::: details Variables Lolly Work reads
Variables marked with a star can also be set for one signal, for example `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`.

| Variable | Default | What |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` * | none | base URL. `/v1/traces`, `/v1/metrics` and `/v1/logs` are added. A URL for one signal is used as given |
| `OTEL_EXPORTER_OTLP_PROTOCOL` * | `http/protobuf` | or `http/json`. `grpc` is refused |
| `OTEL_EXPORTER_OTLP_HEADERS` * | none | `key=value` pairs, never printed |
| `OTEL_EXPORTER_OTLP_COMPRESSION` * | `none` | or `gzip` |
| `OTEL_EXPORTER_OTLP_TIMEOUT` * | `10000` | milliseconds for each export |
| `OTEL_EXPORTER_OTLP_CERTIFICATE`, `_CLIENT_CERTIFICATE`, `_CLIENT_KEY` * | none | files for your own CA and for mutual TLS |
| `OTEL_SERVICE_NAME` | `lolly-work` | `service.name` |
| `OTEL_RESOURCE_ATTRIBUTES` | none | more `key=value` attributes |
| `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` | `otlp` | `none` turns one signal off |
| `OTEL_SDK_DISABLED` | `false` | `true` turns everything off |
| `OTEL_TRACES_SAMPLER`, `OTEL_TRACES_SAMPLER_ARG` | `parentbased_always_on` | `always_on`, `always_off`, `traceidratio` and their `parentbased_` forms |
| `OTEL_PROPAGATORS` | `tracecontext` | `none` ignores an incoming `traceparent` |
| `OTEL_BSP_*`, `OTEL_BLRP_*` | 2048 queued, batches of 512 | span batches every 5 s, log batches every 1 s |
| `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_METRIC_EXPORT_TIMEOUT` | `60000`, `30000` | how often metrics are sent |
| `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` | `cumulative` | or `delta` |

A setting that cannot be used prints one warning at startup. The migrate Job and the render worker export nothing.
:::

::: details What is sent
- **Traces:** one span for each request, with its method and route pattern, such as `GET /api/v1/users/:id`. Database statements and renders have their own spans.
- **Metrics:** the same series as `GET /metrics`, with the same names.
- **Logs:** message, level, method, route, status, duration and error type. `LW_LOG_HTTP` turns the line for each request on or off.

No host name is added. Set `host.name` yourself if you want one.
:::

::: details What is never sent
Never sent: URL paths, query strings, headers, cookies, tokens, client addresses, user agents, request or response bodies, database statement text, error messages, `tracestate`, user ids, email addresses or display names. The [telemetry](telemetry.md) rules apply here too, and the test suite checks every export for these values.
:::

::: details Delivery and back-pressure
Export never delays a request. A full queue drops new records. Answers of 429, 502, 503 and 504 are tried again, and any other refusal drops the batch. `lw_otlp_exported_total{signal}` and `lw_otlp_dropped_total{signal,reason}` count both. On shutdown, the last records are sent within five seconds.

- Metrics are read from the database at each interval, so a database that scales to zero stays awake.
- An incoming `traceparent` is followed. Remove the header at your ingress if outside callers should not decide what is sampled.
- Health checks make spans too. Drop them in the collector if you do not want them.
:::

<!--i:eti-info-->
## More for maintainers

::: details Changing the deployment design system
Use the console or `lw brand` to preview a change first. All replicas need the same mounted files and the same asset store. Change source files by redeploying them. On a read-only deployment, the console shows the list and the steps for the operator. [Design system administration](design-system-administration.md) covers rollback and missing files.
:::

<a id="the-engine-pin-for-work-maintainers"></a>

::: details The engine pin, for Lolly Work maintainers
Lolly Work uses the open-source engine unmodified, at the version in `engine-pin.json`.

```bash
pnpm run verify:engine-pin       # runs before pnpm test
pnpm run repin-engine            # report how far behind the pin is; changes nothing
pnpm run repin-engine --apply    # update vendor/ and the pin, then test
```

The report compares the pin with the checkout at `LOLLY_OSS_DIR`, or `../lolly`. If `--apply` fails, the earlier engine and pin are put back. After it succeeds, review the diff, including the bridge-contract version label, and commit. [Status](status.md) covers the risk of an old pin.

The PostgreSQL tests run only with `LW_TEST_DATABASE_URL` set. The [contributing guide](https://github.com/lolly-tools/lolly-work/blob/main/CONTRIBUTING.md) covers the other checks.
:::

<!--i:eti-link-->
## Related

- [Deployment](deployment.md)
- [Configuration](configuration.md)
- [Audit](audit.md)
- [Status](status.md)
