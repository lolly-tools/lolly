# Render jobs and batches

Send Lolly Work one request, or up to 200 rows at once, and fetch the finished files when they are ready. Each job is stored, so a restart loses nothing.

::: try crew-certificate ticket crew-avatar
:::

For a quick file with no stored job, use [`GET /render`](sharing.md#server-renders).

<!--i:eti-download-->
## Render once and fetch the file

**1. Save a request** as `render.json`, using a tool from your instance:

```json
{
  "toolId": "certificate",
  "format": "pdf",
  "inputs": { "firstname": "Nadia", "lastname": "Okafor", "awardtopic": "Stage crew" }
}
```

**2. Submit the job.** The answer has the job's id:

```bash
lw renders submit render.json --idempotency-key nadia-v1 --json
```

**3. Check the job, then save the file:**

```bash
lw renders show <renderId> --json
lw renders output <renderId> --out nadia.pdf
```

PDF, JPG, video and tools with scripts need the [render worker](deployment.md#with-a-render-worker).

::: figure work-renders-states
A job is queued, then running, then succeeded, failed or cancelled. A retry is a new job that points back at the one it replaces.
:::

::: details List, cancel, retry and deliver
```bash
lw renders list --json
lw renders cancel <renderId>
lw renders retry <renderId> --idempotency-key nadia-retry --json
lw renders evidence <renderId> --out evidence.json
lw renders deliver <renderId> --destination campaign-archive --name "Nadia's certificate"
```

`deliver` sends the finished file to an [organisation destination](delivery.md#delivering-an-automation-output).
:::

::: details Request settings and retries
- **Idempotency key.** Send the same key and request again and you get the original job, so keep the key if a response is lost. The same key with different values answers `409 IDEMPOTENCY_KEY_REUSED`.
- **`priority`** is 0 to 9, and higher runs first.
- **`maxAttempts`** is 1 to 5, and 3 by default. A temporary failure is tried again. Invalid input and policy refusals stop at once.
- **`callbackUrl`** makes a call [when the job finishes](#be-told-when-a-render-finishes).
- **Cancel** keeps the job's record and stops it from publishing a file.
- **Retry** makes a new job with `retryOf`, and the original record stays the same.
:::

::: details HTTP routes
| Method and path | Result |
|---|---|
| `POST /api/v1/renders` | `202` for a new job, `200` for a repeated key |
| `GET /api/v1/renders?limit=50&offset=0` | your own jobs, 1 to 100 a page, with `nextOffset` |
| `GET /api/v1/renders/:id` | request, state, attempts and output receipt |
| `GET /api/v1/renders/:id/output/default` | the file. `409` before success or if the file fails its check, `410 OUTPUT_EXPIRED` after [retention](#hosting-and-recovery), `410 OUTPUT_UNAVAILABLE` if the file is missing |
| `GET /api/v1/renders/:id/evidence` | receipt and render identity. `404 EVIDENCE_UNAVAILABLE` for older outputs |
| `DELETE /api/v1/renders/:id` | cancels queued or running work. `409` when finished |
| `POST /api/v1/renders/:id/retry` | a new job from a failed or cancelled one |
| `POST /api/v1/renders/:id/deliveries` | sends the output to a destination |

The create, retry and delivery routes accept an `Idempotency-Key` header.
:::

::: details Who can render
You must sign in or use a service token, even on an open instance. A job belongs to the person or token that sent the request. Each attempt checks tool visibility, `tool.use` and `export.server` again, so a disabled member or a revoked token stops queued work. The owner can cancel a job at any time.

A [service token](enterprise-identity.md#service-tokens) with scopes needs `render`, and `delivery` to send files. An agent can use the same jobs over [MCP](automation-api.md#connect-an-agent-over-mcp). All these routes share `rateLimit.automation`.
:::

<!--i:eti-layers-->
## Batches with durable rows

A batch makes one file for each row. Save this as `batch.json`:

```json
{
  "toolId": "certificate",
  "format": "pdf",
  "inputs": { "awardtopic": "Stage crew" },
  "rows": [
    { "key": "nadia", "inputs": { "firstname": "Nadia", "lastname": "Okafor" } },
    { "key": "tomas", "inputs": { "firstname": "Tomas", "lastname": "Lindqvist" } }
  ]
}
```

```bash
lw render-batches submit batch.json --idempotency-key crew-v1 --json
lw render-batches show <batchId> --json
lw render-batches archive <batchId> --out crew.zip
```

If a row fails, retry the batch. The rows that succeeded are kept:

```bash
lw render-batches retry <batchId> --idempotency-key crew-v1-retry --json
```

::: figure work-renders-batch-retry
A batch retry makes a new parent that reuses the rows that succeeded and re-runs only the ones that did not.
:::

::: details Rules for rows and batches
- A batch has 1 to 200 rows. Row keys are unique, up to 80 letters, digits, underscores or hyphens, and start with a letter or digit.
- A row's `inputs` replace the shared ones. A nested object or list is replaced whole.
- The request is at most 512 KiB, and 2 MB once the rows are filled in. One invalid row refuses the whole batch.
- `priority` and `maxAttempts` apply to every row.
- A finished batch is `failed` if any row failed, `cancelled` if any row was cancelled, or `succeeded`. `progress.done` counts all three.
- Successful files can be downloaded even when another row fails.
- `lw render-batches cancel <batchId>` stops unfinished rows and keeps the finished ones.
- Retried rows use today's content and policy, so one batch can have files from two versions of your content.
- To replace rows in the batch, retry the batch. `lw renders retry` on a single row makes a separate job.

The older `/api/v1/batch` route is separate and does not make these jobs.
:::

::: details The batch routes
| Method and path | Result |
|---|---|
| `POST /api/v1/render-batches` | `202` for a new batch, `200` for a repeated key |
| `GET /api/v1/render-batches?limit=10&offset=0` | your own batches, 1 to 20 a page |
| `GET /api/v1/render-batches/:id` | the batch and its rows |
| `GET /api/v1/render-batches/:id/manifest` | the same as a JSON file |
| `GET /api/v1/render-batches/:id/archive` | one ZIP. `409` until every row has finished, or when no row has a file |
| `DELETE /api/v1/render-batches/:id` | cancels unfinished rows |
| `POST /api/v1/render-batches/:id/retry` | a new batch that keeps the successes |
:::

::: details Fill the rows from a data source
Send `bind` in place of `rows` to read a spreadsheet, a JSON file or a [data source](configuration.md#datasources):

```json
{
  "toolId": "certificate",
  "format": "pdf",
  "bind": { "source": "sheets://crew-sheet/Brisbane!A1:F50", "keyField": "badge" }
}
```

| `bind.source` | Reads |
|---|---|
| `cms://<provider-id>/<remote-id>` or `catalog://...` | a JSON, CSV or `.xlsx` catalog asset. Choose a tab with `bind.sheet` |
| `sheets://<data-source-id>/<range>` | a `google-sheets` entry in `dataSources` |
| `airtable://<data-source-id>/<table>` | an `airtable` entry in `dataSources`, for the groups it allows |

`keyField` is the column with each row's key. Without one, rows are called `row-1`, `row-2` and so on. `query`, `sheet` and `as` work as in [`/api/v1/batch`](automation-api.md#make-many-files-at-once).

The source is read once, when you submit. A retry uses the saved rows, even if the source has changed. A source that cannot be read, has a repeated key or has more than 200 rows answers `400 DATA_BINDING_ERROR`, and nothing is made.
:::

::: details Download a batch as one ZIP
Files are called `<row key>.<format>`, and each is checked before it is added. `manifest.json` lists every row with its size and SHA-256, or the reason it is missing: `NOT_SUCCEEDED`, `OUTPUT_EXPIRED`, `OUTPUT_UNAVAILABLE` or `OUTPUT_INTEGRITY`.

A ZIP is at most 2 GiB. A larger batch answers `413 ARCHIVE_TOO_LARGE`, so download those files one by one.
:::

For a campaign, [plan the combinations first](/info/create/content-factory.html#plan-before-rendering). For many channels, languages or dates, see [campaigns and inbound triggers](automation-api.md#campaigns-and-inbound-triggers).

<!--i:eti-megaphone-->
## Be told when a render finishes

Add `callbackUrl` to a request, or `--callback-url <url>` to `submit`. Lolly Work sends one signed `POST` when the job or the whole batch finishes, whatever the result.

The URL must match `notify.webhook.url` or an origin in [`automation.callbacks.allowedOrigins`](configuration.md#automation). Any other URL answers `403 CALLBACK_URL_NOT_ALLOWED`.

::: details What the callback contains
| Render | Batch | Meaning |
|---|---|---|
| `renderId` | `batchId` | the job |
| `state`, `statusUrl`, `deliveryId` | the same, with `progress` | the result, where to read the job, and a key that stays the same on every attempt |
| `outputUrl`, `outputSha256` | `manifestUrl`, `archiveUrl` | the files |
| `outputToken` | `outputToken` | a token that reads them for 24 hours |
| `error` | | `{ code, message }` after a failure |

Send `outputToken` in the `x-lw-render-token` header. It reads that job's files and nothing else, under the job owner's current grants, so the receiver needs no account.

Signing headers, retries and recorded results are the same as for [job callbacks](automation-api.md#callbacks). A redirect counts as a failure. The job's `callback` record shows each attempt, and `acknowledged` means that the receiver answered with a 2xx status. The same idempotency key with another URL answers `409 IDEMPOTENCY_KEY_REUSED`.
:::

<!--i:eti-badge-check-->
## Verify the produced file

Add `verification` to a request to check the file before it is published. You can also require a size:

```json
"verification": { "profile": "output-v1", "widthPx": 1200, "heightPx": 630 }
```

If a check fails or cannot be made, the job stops with `OUTPUT_VERIFICATION_FAILED` and no file is published. The size is only a check, so the artwork is not resized. PDF files cannot pass, because Lolly Work has no PDF decoder.

::: details What output-v1 can check
| Output | Checked | Limit |
|---|---|---|
| SVG | XML root, namespace and absolute size, at 96 px/in | 2 MiB. Linked files and visibility are not checked. A size in percent stays unknown |
| PNG, JPEG | the whole picture is decoded, and its size | 32 MiB, 16 million pixels, one frame, 10 seconds |
| MP4, WebM | the container and the video track's size | needs the render worker. Frames are not decoded |
| PDF | the file signature | Size and readability stay undetermined, so the job always stops. Use a production check |

`"verification": "output-v1"` does the same without a size. The checks run after watermarking and signing, and `error.inspection` or the receipt's `inspection` records each result. A verified job never reuses a cached file.

A pass does not mean that the design is right. Someone still has to look at fonts, brand rules, accessibility and print quality.
:::

<a id="production-still-checks-and-permitted-repairs"></a>

<!--i:eti-hammer-->
## Production still and motion checks and permitted repairs

Add `production` with a `contract` to check exact requirements, such as a legal line, on the finished file. If a requirement fails, the job stops with `PRODUCTION_VERIFICATION_FAILED` and no file is published.

[Production checks](/info/production-checks.html) explains how to write the contract.

::: details Profiles, repairs and what the server needs
- The profile is `lolly/production-still-v1` for stills, or `lolly/production-motion-v1` for `mp4` and `webm` with the render worker.
- A still can also have a `repair` plan: input values that Lolly Work may try when a check fails. The tool must offer those values, and a protected input is never changed. It tries at most eight times.
- A requirement that cannot be checked also stops the job.
- `evidence.production` has the measurements, and `productionAttempts` has the repair reports.
- For a `comparison`, put the reference file in `production.referenceBase64`. The request limit of 1 MB still applies.
- PDF checks need `pdfinfo`, `pdftotext` and `pdftoppm` on the server, and decoded video checks need `ffprobe` and `ffmpeg`. Without them the result is undetermined.
- A browser render needs an up-to-date render worker. Font shaping and some resource reads are not recorded.

A pass is not an approval, and it gives no permission to deliver.
:::

<!--i:eti-clipboard-->
## Evidence and identity

Each finished render has a record of what was used to make the file. Download it with `lw renders evidence <renderId> --out evidence.json`.

::: details Execution evidence
The **execution receipt** records the attempt:

- the tool version, its file hashes and the engine version
- hashes of the inputs, profile and groups
- the policy, catalog and design-system versions
- the format, size, watermark, renderer and signing certificate
- each catalog asset that was read, with the SHA-256 of the file
- the SHA-256 of the output

Profile values, credentials and asset files are never copied into the receipt. It has at most 256 assets and 128 KiB of asset details. The receipt stays readable after the file has expired.
:::

::: details Render identity
The **render identity** is a fingerprint of the request and everything the render used. A new tool file, engine, design system or relevant policy gives a new identity. So does any change to the catalog, even to an asset you did not use.

Two renders with the same identity can still differ in their bytes, because of signing times or because a tool read something else. Lolly Work does not reuse files by identity.

If the record does not match when you download the evidence, the answer is `409 EVIDENCE_INTEGRITY`. An identity from a version that this server cannot check answers `409 IDENTITY_VERSION_UNSUPPORTED`.
:::

::: details Lock a render to an earlier one
From the release after %work{version}, add `lockTo` with the id of one of your finished renders of the same tool:

```json
{ "toolId": "certificate", "format": "pdf", "inputs": { "firstname": "Ana" }, "lockTo": "rnd_example" }
```

If the tool, engine, design system, policy, renderer, or a library file or font that both renders read has changed, the job fails with `DEPENDENCIES_CHANGED` and a list of the changes. The inputs may differ. A lock cannot bring an old version back.
:::

::: details What a receipt does not prove
- **It is partial.** Fonts, template resources and nested pieces are not all recorded. Each receipt lists its `limitations`.
- **A worker render records less.** The worker's own engine, fonts and assets are not confirmed.
- **An empty asset list** means that no reads were recorded. The file may still depend on something.
- **Later renders are not fixed.** A retry uses today's content and policy.
- **It is not signed, and it is not an approval.** Content Credentials and [approvals](approvals.md) are separate.
:::

<!--i:eti-refresh-->
## Hosting and recovery

The standalone server runs jobs by itself. Use PostgreSQL and a persistent file store, because memory mode loses everything when the process stops.

Files are kept until you set [`policy.retention.renderOutputDays`](configuration.md#telemetry-activity-and-retention), so include them in your storage plan and backups. After that many days the file is deleted, and its record and receipt stay.

::: warning Function-only hosting refuses these jobs
The answer is `503 RENDER_RUNNER_UNAVAILABLE`. The `/render` and `/jobs` routes still work there.
:::

::: details How jobs are run and recovered
- Each process runs two jobs at a time and looks for work once a second. `LW_BACKGROUND_POLL_MS` changes the wait, and `0` turns the timer off.
- An attempt has 120 seconds and a 32 MiB limit.
- If a server stops, another one takes over the job within about 30 seconds and uses one more attempt. A job can therefore run more than once, but only one result is kept.
- Every server must use the same database, file store and mounted content.
- Apply migrations `0032_render_resources.sql`, `0033_render_batches.sql` and `0079_durable_render_parity.sql` first.
:::

::: details When files expire
A daily sweep marks old files, and they answer `410 OUTPUT_EXPIRED` from then on. The audit log records `render.output.expire`. A file that a delivery uses is kept as long as the delivery. A batch retry makes an expired row again.
:::
