# Automate with the Lolly Work API

Your Lolly Work server renders on-brand files for a script, a pipeline or an agent, with the same
tools, design system and policy as the Lolly apps. This page goes from a token to a finished file,
then covers schemas, the document verbs, background jobs, batches and provider assets.

<a id="automate-with-the-work-api"></a>

Every other route the console, the `lw` CLI and the apps call is in the
[Lolly Work API reference](api.md).

<!--i:eti-file-plus-->
## Render your first file

**From a token to a file**, in four steps:

::: steps
- <!--i:eti-lock--> **[Get a token](#before-you-start-a-token-and-a-permission)** An owner mints one with only the reach it needs. The secret, `lwt_…`, is shown once.
- <!--i:eti-search--> **[Ask what the token may do](#find-out-what-you-can-do)** The formats this server renders, and whether the token may render.
- <!--i:eti-sliders--> **[Read the tool's inputs](#read-a-tool-s-effective-schema)** The inputs this caller may set, after policy and design-system rules.
- <!--i:eti-download--> **[Render](#render-and-the-other-document-verbs)** The tool, the format and the inputs go in, and the file comes back.
:::

```bash
lw tokens create --label ci --scopes render   # an owner mints the token
export LW_TOKEN=lwt_...
curl -H "Authorization: Bearer $LW_TOKEN" https://work.example.com/api/v1/discovery/me
curl -H "Authorization: Bearer $LW_TOKEN" -H 'content-type: application/json' \
  -d '{"toolId":"qr-code","format":"svg","inputs":{"url":"https://example.com"}}' \
  https://work.example.com/api/v1/render > qr.svg
```

::: check `qr.svg` holds the file
The answer is the file, with its media type, an `x-lolly-cache-key` header and an
`x-lolly-brand-check` header (see [design-system rules](#design-system-rules)).
:::

Add `?async=1` to get a job instead. Poll the job, or have the server call you back.

::: figure work-automation-api-journey
The path a script takes: a token, a check of what the token may do and which inputs it may set,
then a render that answers with the file or with a job.
:::

<!--i:eti-lock-->
## Before you start: a token and a permission

**The token.** Owners (`token.manage`) mint service tokens from the console or
`lw tokens create --label <name> --scopes <scope,...> [--tools <id,...>] [--days <n>]`. The label,
up to 80 characters, is the name of the automation that has the token. A token lasts 90 days unless you
choose 1 to 365. Send it as `Authorization: Bearer lwt_…`. The `lw` CLI reads it from `LW_TOKEN`
or `--token`. The routes are in [service tokens](api.md#service-tokens).

**The scopes.** Scopes say which routes a token may reach:

| Scope | What it opens |
|---|---|
| `render` | `POST /api/v1/render`, durable renders, render batches, campaigns and editions (`/api/v1/campaigns*`), `POST /api/v1/batch`, their jobs, tool schemas, `POST /api/v1/validate` and `POST /api/v1/intents/resolve` |
| `documents` | compile, validate, inspect, measure, optimize, diff and package, their jobs and tool schemas |
| `files` | uploads and file references |
| `delivery` | listing destinations, sending this token's own finished job, render or campaign cells (`/api/v1/campaigns/:id/deliveries`) to one, and reading or retrying those deliveries |
| `catalog.read` | catalog files, tool files, catalog fields and catalog search |
| `audit.read` | the audit trail and its head |
| `approvals.request` | opt-in: filing an export review on this token's own finished render or requesting a campaign slice approval (`POST /api/v1/campaigns/:id/slices/approve`), reading those requests and withdrawing them. Deciding stays with people ([requests from agents](partner-approvals.md#requests-from-partners-agents)) |

Every scoped token can read `GET /api/v1/discovery`, `GET /api/v1/discovery/me` and
`GET /api/auth/session`. Any other route answers `403 TOKEN_SCOPE`. A new route stays closed
until a release adds it to a scope. `--tools` limits the token to the listed tools wherever a
request gives a tool id: schemas, renders, batches, jobs and the document verbs. Scopes and the
tool list are fixed when the token is minted. To change them, mint a new token.

**The role.** A token with scopes and no `--role` takes the `automation` role. That role holds
`tool.use`, `export.server`, `delivery.create`, `catalog.read` and `audit.export`, so a `render`
token needs no admin authority. No person can hold this role. Scopes can also go with another
role, and then a route must pass both. A scope only narrows: a `viewer` token with the `render`
scope still cannot render. A token with no scopes reaches all that its role allows and needs
`--role`, which is any role but `guest` or `automation`.

**The permission.** Rendering on the server needs `tool.use` for the tool and `export.server`.
Admins and the `automation` role hold `export.server` by default. A grant can give it to anyone
else. A token with the `member` role cannot render until someone grants that permission. The
other verbs need `tool.use` for any tool they name. A deny grant on `user:svc_<id>` also applies to
a scoped token.

**What a token is.** A token acts as its own account, with its role and no groups. Its jobs and
[file references](api.md#file-references) belong to the token, not to the owner who minted the
token. A token is refused wherever a person has to decide or act, such as deciding an approval,
a delivery to a destination that needs approval and live collaboration. A token holding
`approvals.request` may ask for that approval. Its delivery then waits for a person instead of
being refused.
[Who can call what](api.md#who-can-call-what) lists every credential.

On an `open` instance, a caller with no credential may also use and render any tool that no
visibility rule hides. On a `gated` instance, every route on this page except the public
`GET /api/v1/discovery` answers `401` without a credential. A job's result token counts as a
credential for that job's result.

<!--i:eti-search-->
## Find out what you can do

| Route | Who | What it answers |
|---|---|---|
| `GET /api/v1/discovery` | public | What this deployment can do, the same for everyone: document API and engine versions, server render formats, hooked tools, Content Credentials, automation verbs and batch limits, live collaboration, document agents, the [organisation MCP endpoint](#connect-an-agent-over-mcp) (`agents.organisationMcp`), whether [file references](api.md#file-references) are on (`files.references`), and `unavailable` entries for what it lacks. Shared caches may hold it; it carries an ETag |
| `GET /api/v1/discovery/me` | member or service token; anyone on an instance that is not `gated` | What the caller can do: `principal` (`member`, `service` or `guest`), `can` bits for `tool.use`, `export.server`, `export.request`, `delivery.create` and `catalog.read`, which a scoped token holds only when its scopes reach them, provider reference schemes that resolve for the caller, for a scoped token its `token` with `scopes`, `scopesVersion` and `tools`, limits, the render worker's live readiness when one is configured, and `unavailable` entries. Private, never cached |
| `GET /api/v1/discovery/tools?limit=&cursor=` | as above | The tools the caller can use, sorted by id, 25 a page by default and at most 100. Each entry has `name`, `version`, `renderer`, the server `formats` the caller may request, `can.render`, its schema URL and `unavailable` entries. `next` is an opaque cursor, or `null` on the last page |
| `GET /api/v1/schema/:toolId?view=&format=&template=` | `tool.use` | The caller's effective input schema (below). `view=raw` returns the tool's own schema and needs `policy.edit`. `format` selects the output format whose design-system rules apply. Without it, the schema carries only the rules that apply to every format. `template=inst/<id>` describes a render that starts from that published template, for a template the caller's feed carries ([templates by purpose](partner-programmes.md#templates-by-purpose)) |

Discovery lives under `/api/v1`, not `/.well-known/`. On a shared origin, `/.well-known/` belongs
to the web shell, whose static `/.well-known/lolly.json` describes the shell. For the same reason,
the list of [brand pages](design-system-administration.md#find-the-pages-on-an-instance) lives at
`/api/v1/brand-pages/public`. The one exact path `/.well-known/lolly-brand.json` also answers, as a Lolly convention.

<!--i:eti-sliders-->
## Read a tool's effective schema

`GET /api/v1/schema/:toolId` answers with `apiVersion` and `schema`. The schema is this caller's
effective schema. It combines the tool, the caller's tool policy, the design-system choice rules
for the format and the deployment's render probe:

- The response omits an input the policy hides, including from `properties` and `required`.
- A locked input has `readOnly: true` and, when the rule carries a value, that value as `const`
  and `default`. The server applies the locked value. Leave the input out of requests: sending it
  is refused with `INPUT_LOCKED`.
- A choice input gains an `enum` of the values the policy allows, narrowed to the tool's own
  options when it declares some. A reviewed design-system choice rule does the same, with
  `reason` naming the rule.

The `ETag` header changes with any change to the effective contract, so `If-None-Match` answers
`304` while the contract holds. A script can cache the schema and re-check the schema with one
header.

::: details The rest of the schema response
The response adds `view`, `toolId`, `tool` (`name`, `version`), `versions` (`engine`, `tool`,
`policy`, `design`, `catalog`, and `rules` when design-system rules apply), `policy`, `render`
(`renderer`, `formats`, and `format` when one was requested), `unavailable` and `etag`.

Each `policy` entry is one change the policy made: an `effect` of `locked`, `choice` or
`format-excluded` with the `input` or `format`, plus the overlay's name as `by` and the rule's
`reason` when they exist. Entries never show groups or values from rules that do not apply to
the caller.
:::

Each `unavailable` entry, here and in discovery, identifies one `format`, `action` or `feature`
with a stable `code` and a `reason`.

::: details Every `unavailable` code
| Code | Meaning |
|---|---|
| `WORKER_NOT_CONFIGURED` | the format needs the Chromium render worker, and this deployment does not run one |
| `UNSUPPORTED_FORMAT` | the deployment does not produce this format on the server; the web app can still export that format |
| `HOOKED_TOOL_NEEDS_CHROMIUM` | the tool runs scripts, and no worker is configured |
| `TOOL_REQUIRES_UNMET` | the tool needs host APIs the in-process render host does not provide |
| `SVG_TEMPLATE_REQUIRED` | the tool lays out HTML, which needs the Chromium render worker, and no worker is configured |
| `FORMAT_NOT_ALLOWED` | tool policy does not allow the format |
| `FORBIDDEN` | the caller lacks the permission, such as `export.server` for `render` |
| `RENDER_BUSY` / `WORKER_UNREACHABLE` | the configured worker is at capacity or did not answer its readiness check |
| `TOOL_UNAVAILABLE` | the deployment cannot load the tool |
:::

<!--i:eti-map-pin-->
## Start from what the piece has to do

`POST /api/v1/intents/resolve` takes a [visual intent](/info/visual-intent.html): what the piece has to do, where it will be seen and what it has to say. It answers with the tool this caller can render it with on each surface, the input values, what is missing and why. It renders nothing.

```bash
curl -X POST "$LW_BASE/api/v1/intents/resolve" \
  -H "Authorization: Bearer $LW_TOKEN" -H 'content-type: application/json' \
  -d '{ "version": 1, "purpose": "direct", "surfaces": [{ "id": "social-square" }],
        "content": { "url": "https://example.com/spring" } }'

lw intent resolve intent.json   # exits 0 when every surface is ready, 4 otherwise
```

The answer has the shape in [Reading the answer](/info/visual-intent.html#reading-the-answer), the same as `lolly intent` and `lolly_resolve_intent`. No model is in this path. The same request and the same tools give the same answer. A prompt is carried and never read.

**What this caller gets.** The route applies the render routes' rules, so the answer is true for this caller on this instance:

- A tool appears only when the caller may render that tool: the `render` scope, `tool.use`, `export.server`, the token's tool list and tool visibility all apply. A hidden tool appears nowhere in the answer, and preferring one reads like preferring a tool that does not exist.
- A tool appears only when this deployment and tool policy leave it a format. Many tools with a declared purpose lay out HTML or run hooks, so an instance with no render worker offers few of them and can answer `refused`. Discovery's `unavailable` says which tools need the worker.
- A tool with no [`intents.json`](/info/tool-manifest.html#what-a-tool-is-for-intents-json) is not offered.
- A locked or hidden input is never filled. Content meant for one is listed in `unused`, and a role that needs one is met when the server holds a value.
- Choices narrow to what policy allows. A purpose or a declared surface that depends on a value this caller may not set is not offered. An input limited to a list of values can be filled from an intent only when it is a `select`.

**Render what comes back.** Send a `ready` surface's `toolId`, `format` and `inputs` to `POST /api/v1/renders` or `POST /api/v1/render`. When its `sizeSetBy` is `export`, add the `width`, `height` and `unit` from `exportDims` to `inputs`. `POST /api/v1/validate` checks `inputs` without the size. Where a surface lists `gaps`, ask the person for those values.

The route applies the design-system rules every format shares. A rule for one format is checked when that format renders, so a render can still refuse a value with `INPUT_NOT_ALLOWED`.

**Nothing is kept.** The route writes no audit record, like `POST /api/v1/validate`. It has no background mode, because a job record would hold the request: `?async=1` and `Prefer: respond-async` change nothing. The prompt and other free text go back to the caller and are not stored or logged. The route shares the automation rate limit.

**What a render records.** From the release after %work{version}, a render can record the intent in its Content Credential. Add `intent` to `POST /api/v1/renders`, `POST /api/v1/render` or the `render_tool` MCP tool, with the body you sent here as `request`, and `surface` when the intent has more than one:

```json
{ "toolId": "qr-code", "format": "png", "inputs": { "url": "https://example.com/spring" },
  "intent": { "request": { "version": 1, "purpose": "direct", "surfaces": [{ "id": "social-square" }],
    "content": { "url": "https://example.com/spring" } } } }
```

Lolly Work works the intent out again, so a tool that does not answer the intent is refused. The purpose, surface and language go in as words. The prompt, audience, occasion and region go in as fingerprints only, whatever `recordPrompt` says. The answer has `x-lolly-intent: recorded`, or `not-recorded` when the instance does not sign files. In release %work{version}, use [the command line and the MCP server](/info/visual-intent.html#what-goes-in-the-file) instead.

A request the parser refuses answers `400 INTENT_INVALID` with `errors`, a list of `{ code, path, message }`. A body over 512 KiB answers `413 PAYLOAD_TOO_LARGE`. A caller who can render no tool here gets `403 FORBIDDEN`.

<!--i:eti-download-->
## Render and the other document verbs

The automation surface mirrors the open-source engine's document verbs:

| Route | What it does |
|---|---|
| `POST /api/v1/render` | renders a file: `{ toolId, format, inputs }`. `format` is required (`400 INVALID_INPUT` without one). Needs `export.server` |
| `POST /api/v1/compile` | turns `{ toolId, inputs }` into a document, with locked values applied |
| `POST /api/v1/validate` | checks inputs and reports problems as errors, without rendering |
| `POST /api/v1/inspect` | describes a file (sent as below) or a document |
| `POST /api/v1/measure` | measures a document, sent as `document` or as `{ toolId, inputs }` |
| `POST /api/v1/optimize` | shrinks a file (sent as below), or optimizes a document |
| `POST /api/v1/diff` | compares two documents, `a` and `b` |
| `POST /api/v1/package` | packs a compiled `document`, or `{ toolId, inputs }`, into a `.lolly` file |

Inputs travel as JSON in `inputs`, not as URL merge fields. Schema, compile, package and render
all enforce the caller's `tool.use` decision and the tool-visibility overlay, so a document verb
cannot reveal a tool hidden from that caller.

**Policy.** Compile, validate, package and the rows of a batch check inputs against the same
policy the schema shows:

- compile and package refuse a locked, hidden or not-allowed input with `422` and the code the
  render route uses (`INPUT_LOCKED`, `INPUT_HIDDEN` or `INPUT_NOT_ALLOWED`), with the `input`,
  `by` and `reason`;
- validate reports the same codes as errors, and does not count a missing locked or hidden input
  against the caller;
- a batch row that breaks the policy fails `ROW_VALIDATION_FAILED` before the job is queued;
- durable renders and render batches check the current policy at each attempt, so one admitted
  before a policy change records that attempt's failure with the same codes.

### Design-system rules

A design-system rule can apply to some output formats only. Compile, validate and package take an
optional `format` the tool declares, and apply that format's rules, as the schema read with the
same `format` shows. Without one, they apply only the rules every format shares. A batch
row is checked against the rules for the batch's `format`, and a render against the rules for
its own format.

Rules that are not choices, such as a text length, are not in the schema. The render checks them
and refuses a value that breaks one with `BRAND_RULE_VIOLATION`. A render's
`x-lolly-brand-check` header reports the check, and durable output metadata carries `brandRules`
with its disposition, scope and revision. A passing check is not a review of how the output
looks. Policy editors publish the rules through
[managed rule mappings](api.md#managed-rule-mappings).

### Files in, files out

`/inspect` and `/optimize` take the file in one of four ways:

- `bytesBase64`, the bytes in the request;
- a provider `source` (see [provider assets](#assets-from-providers));
- `upload: { id, checksum }`, the caller's own finished `automation-input`
  [upload](api.md#uploads), for a file too large for one request;
- `file: { id, checksum }`, one of the caller's [file references](api.md#file-references).

`/optimize` with `output: "file"` saves its output as a new file reference for the caller and
answers `{ file, bytes, savedBytes, stages }` instead of `bytesBase64`.

<!--i:eti-url-->
## Render from a URL

`GET /render/<toolId>.<format>?<inputs>` renders with the inputs in the query, the way a Lolly
share link carries them. It suits an image tag or a script with no JSON body.

Who may call it: a member who may use the tool and holds `export.server`; a guest whose link
opens that tool; or, on an `open` instance, anyone without signing in, for a tool visible to
everyone. A service token cannot call this route, because the route reads only a session or a
guest link. A script with a token uses `POST /api/v1/render`. A query that is not in canonical
order gets a `308` to the canonical one.

For worker-backed renders, asset inputs use the same URL encoding as the Lolly shell. A
`user/team/<fileId>` reference is resolved to that project's file endpoint only when the
submitter can read the project and the file belongs to the render's scoped read ticket. The
worker receives no general session credentials. Private files outside that scope stay out of
reach. Inline baked assets keep their original bytes.

<!--i:eti-clock-->
## Run work in the background

Any document verb, render or package takes `?async=1`, or `Prefer: respond-async`, and answers
`202 { jobId, statusUrl }` with a `Location` header.

| Route | What it does |
|---|---|
| `GET /api/v1/jobs` | the caller's jobs |
| `GET /api/v1/jobs/:id` | one job: its state, progress, `resultSha256` (computed from the output bytes, `null` until a result exists), `resultToken` and `callback` |
| `GET /api/v1/jobs/:id/result` | the finished result |
| `DELETE /api/v1/jobs/:id` | removes queued work or retained output; `409 JOB_OUTPUT_IN_USE` while a delivery retains that output |
| `POST /api/v1/jobs/:id/deliveries` | sends a completed render to an [outbound destination](api.md#outbound-delivery) without a download and upload round trip; the delivery shares the immutable result and records the job id |

Jobs belong to the member or service token that created them. Repeating a request with the same
`Idempotency-Key` returns its existing job. Reusing that key for different request bytes returns
`409 IDEMPOTENCY_KEY_REUSED`.

### Callbacks

A job can call you back when it settles. `callbackUrl` is used only when it exactly matches the
instance's own webhook endpoint, `notify.webhook.url` ([configuration](configuration.md#notify)), or
uses an origin listed in [`automation.callbacks.allowedOrigins`](configuration.md#automation).
Each callback carries `x-lolly-timestamp` and an `x-lolly-signature` header signed with
`LW_WEBHOOK_SECRET`. The body is `{ jobId, state, resultUrl, resultToken, deliveryId }`.

`resultToken` is a 24-hour token for that one job's result. Send it as the `x-lw-job-token`
header on `GET /api/v1/jobs/:id/result`. The receiver then needs no session of its own. A
completed job resource carries the same `resultToken`, and `null` before then.

::: warning A token in the result URL reaches logs, and stops working later
A token in a URL, as in `resultUrl?token=…`, ends up in access, proxy and CDN logs. In Lolly
Work 1.1.2 and 1.2.0, `resultUrl` still carries `?token=`, and the result route still accepts the
query token with a `Deprecation` header ([RFC 9745](https://www.rfc-editor.org/rfc/rfc9745)). A
later release drops the query from `resultUrl` and refuses a query token. Move receivers to the
header now.
:::

Callbacks go through a durable outbox. The write that settles a job also stores its callback.
Any Lolly Work process sends callbacks that are due, so a callback cut off by a restart is sent
again.

Every attempt for one job carries the same id, in `x-lolly-delivery-id` and as `deliveryId` in
the signed body. Act on each id once. That is the idempotency contract of a signed-HTTPS
delivery. Each attempt has a fresh timestamp, signature, result URL and result token. A refusal,
a timeout or a dropped connection is retried after 5 s, 30 s, 2 min, 10 min and 30 min, six
attempts in all.

The job reports `callback: { id, state, attempts, lastOutcome, lastStatus, nextAttemptAt }`:

- `state` is `pending`, `acknowledged` (the receiver answered 2xx) or `failed`. Lolly Work never
  reports a callback as delivered, because a 2xx answer does not show what the receiver did next.
- `lastOutcome` is `acknowledged`, `refused`, `uncertain` (the request may have reached the
  receiver) or `not-sent` (the URL is not approved, or no signing secret is configured).
- `callbackFailed` stays `true` until the receiver acknowledges.

<!--i:bell-->
## Follow what happens on the instance

A callback announces one job. An event subscription, from the release after %work{version}, sends
your server everything that happens in the topics you choose:

| Topic | For example |
|---|---|
| `deliveries` | `delivery.delivered`, `delivery.failed`, `delivery.unresolved` |
| `renders` | `render.create`, `render.cancel`, `render.output.expire` |
| `approvals` | `approval.submit`, `approval.approve`, `approval.reject` |
| `library` | `catalog.submit`, `catalog.version`, `catalog.rollback` |
| `brand` | `brand.edit.send`, `brand.page.publish` |
| `campaigns` | `campaign.edition.created`, `campaign.slice.approved` |
| `projects` | `project.create`, `project.file-upload` |
| `templates` | `programme.template.publish`, `programme.template.retire` |

```sh
lw events add https://hooks.example.com/lolly --label "Website" --topics deliveries,approvals
lw events                                  # every receiver, and how each one is doing
lw events read --topics deliveries         # read the feed yourself
lw events replay evs_example --from 1200   # send again from this event
```

Adding or changing a receiver needs `audit.export` and `policy.edit`, and an address the instance
approves, as for a callback. The routes are `/api/v1/event-subscriptions` and `/api/v1/events`.

- **An event is short on purpose.** It has an `id`, `seq`, `at`, `type`, `subject` and a few facts
  such as `state` and `format`. Titles, file names, people and addresses are left out. For more,
  read the record itself with a token that has access.
- **Some things are in no topic:** sign-ins, tokens, people, grants and policy.
  [SIEM forwarding](audit.md) covers those.
- **Events arrive in order, in batches of up to 50,** signed like a callback. After a failure the
  same batch is sent again, so an event can arrive twice with the same `id`.
- **A receiver that fails for about a day is stopped,** and the person who added the receiver is
  told. Turn the subscription on again with `lw events resume`, and events go on from where they
  stopped.
- **Audit retention can remove events before they are sent.** The next batch then has
  `removedThroughSeq`, the last event that is gone.

<!--i:eti-copy-->
## Make many files at once

`POST /api/v1/batch { toolId, format, rows, keepGoing?, retries?, concurrency?, priority? }`
always creates a job and produces one ZIP. Requested concurrency is capped at four in this
process, priority at 0 to 9 and retries at three. Progress shows as `{ done, total }`. The ZIP's
`manifest.json` records every row outcome.

In place of `rows`, `bind: { source, query?, as? }` reads JSON or CSV from a governed provider:

- `as` may be the JSON Schema the schema route returns. Every row is also checked against the
  tool before the row is queued;
- `query` is a typed, nested equality selector, forwarded to the provider and enforced again over
  the returned objects;
- CSV follows RFC 4180, including quoted commas, escaped quotes and embedded newlines, and its
  cell values are strings.

For batches whose rows each need their own durable record, use
[render batches](#durable-renders) instead.

<!--i:eti-globe-->
## Assets from providers

Provider references are resolved during compile, before the render cache identity is computed:

- `image://brand`, `catalog://` and `library://` stay local and work offline.
- `cms://<provider-id>/<remote-id>` uses that enabled catalog provider's stored credential,
  exposure and lifecycle.
- `net://<operator-allowed-origin>/<path>` reaches only origins present in provider
  configuration.

Both remote kinds are bounded in time and bytes and content-addressed. They pass through
immutable resize, format-conversion and metadata-strip stages.

<!--i:eti-badge-check-->
## Durable renders

`POST /api/v1/renders` submits a persistent single-tool request that survives a restart. List or get its state, retrieve its verified output, cancel it, or create a retry through the same API. The same
API lists renders, reads a render's state and verified output, cancels a render or creates a retry.
The standalone server recovers expired leases. Function-only hosts refuse new submissions.
[Recoverable renders](renders.md) has the request contract, routes, limits and deployment
requirements.

- **Evidence.** New durable outputs expose a partial execution receipt at
  `GET /api/v1/renders/:id/evidence`: loaded source hashes, prepared context, observed asset byte
  digests and the output digest under the same lease. The receipt lists its own coverage gaps.
  The receipt is not a complete dependency lock. The download includes the output's
  [render identity](renders.md#render-identity), which binds the typed request to the resolved
  tool source, engine version, sources and effective policy.
- **Verification.** Render and batch requests accept `verification: "output-v1"`, or
  `verification: { profile: "output-v1", widthPx: 1200, heightPx: 630 }`. These checks read the
  final file back before publication. Failed required checks keep `error.inspection` and publish
  no output. The [verification profile](renders.md#verify-the-produced-file) lists formats and
  measurement limits. A passing check is not design approval.
- **Production checks.** Durable render and batch requests accept
  `production: { contract, referenceBase64?, repair? }` for the engine's
  `lolly/production-still-v1` and `lolly/production-motion-v1` (`mp4` and `webm` with a render
  worker) profiles. The
  contract and repair choices are part of request identity and retries. A contract can protect a
  runtime input with `kind: "input"`, a declared input id in `location` and a canonical JSON
  SHA-256 in `expected`. Such a check needs observed runtime values, which file-only inspection
  cannot reconstruct. Failed required checks return no artifact and keep
  `PRODUCTION_VERIFICATION_FAILED` diagnostics on the render record. See
  [production still and motion checks](renders.md#production-still-and-motion-checks-and-permitted-repairs).
- **Callbacks.** `callbackUrl` on a render or batch request sends one signed `POST` when the
  request finishes, through the same outbox as job callbacks. A batch calls back once. The URL is
  refused at submission unless this instance accepts that URL. See [be told when a render finishes](renders.md#be-told-when-a-render-finishes).
- **Delivery.** `POST /api/v1/renders/:id/deliveries` sends a finished output to an organisation
  destination by reference, under the same rules as a job output
  ([delivering an automation output](delivery.md#delivering-an-automation-output)).
- **Render batches.** `POST /api/v1/render-batches` creates a parent and up to 200 independent
  child renders in one atomic step, from typed rows or from a governed data source with `bind`. Read
  its ordered rows and output receipts, download a JSON manifest or the outputs as one ZIP, cancel
  unfinished rows or retry a terminal batch while keeping its successful children. The
  [batch API](renders.md#batches-with-durable-rows) is separate from the `/api/v1/batch` job and
  ZIP contract.

<!--i:eti-calendar-->
## Campaigns and inbound triggers

### Multi-edition campaigns and social calendars

`/api/v1/campaigns` coordinates a matrix of durable renders across channels, locales or scheduled
slots (up to 200 cells per edition), with console management at `/admin#/campaigns` and Lolly
Batch calendar sync:

- **Editions and cell reuse.** `POST /api/v1/campaigns/:id/editions` expands the campaign's matrix
  or live [`dataSources`](configuration.md#datasources) binding (`sheets://` or `airtable://`),
  computes a dependency hash per cell, reuses unchanged cells from the parent edition and queues new
  durable renders only for cells whose inputs, bindings or tool changed. `GET /api/v1/campaigns/:id/diff`
  compares any two editions.
- **Social calendar, embargo and `.ics` feed.** Each cell carries schedule status, editorial copy,
  `publishAt`, `timezone`, `embargoUntil`, `expiresAt`, `destinationId` and `assignee`
  (`PATCH /api/v1/campaigns/:id/cells/:cellKey`, `POST /api/v1/campaigns/sync-calendar`,
  `GET /api/v1/campaigns/calendar`). `POST /api/v1/campaigns/:id/calendar-token` mints a revocable
  token for `GET /api/v1/campaigns/:id/calendar.ics`, so external calendar apps subscribe read-only.
- **Slice approvals and scheduled delivery.** `POST /api/v1/campaigns/:id/slices/approve` raises an
  approval for a coordinate slice ([review a campaign slice](approvals.md#review-a-campaign-slice)).
  `POST /api/v1/campaigns/:id/deliveries` stages signed `lolly/release-packet-v1` Release Packets,
  refuses embargoed or expired cells unless scheduled via `deliverNotBefore`, and records published
  URLs on each cell.

### HMAC inbound webhook triggers

Admins can register inbound webhook endpoints (`POST /api/v1/triggers`) that let an external CMS,
spreadsheet automation or Git hook trigger a `render`, `render-batch` or `campaign-edition` under a
bound principal (`user:<id>` or `svc_<id>`) without handing out a bearer service token:

- Creation returns the trigger secret once (sealed at rest with `LW_CREDENTIAL_SECRET`); rotate it
  with `POST /api/v1/triggers/:id/rotate-secret` or delete the trigger with
  `DELETE /api/v1/triggers/:id`.
- Callers `POST /api/v1/triggers/:id` with `x-lolly-timestamp` (Unix seconds or milliseconds) and
  `x-lolly-signature: v1=<hex-hmac-sha256>` over `<timestamp>.<rawBody>`.
- Lolly Work rejects timestamps outside `replayWindowSec` (10 to 3,600 seconds, default 300) and
  records every signed message, and every nonce sent with one, in `inbound_trigger_replays`. The same
  body with the same timestamp counts once, even with a new nonce.

<!--i:eti-sparkles-->
## Connect an agent over MCP

`/api/v1/mcp` is the organisation MCP endpoint: an agent connects with a service token and can do what that token can do on this instance. MCP (Model Context Protocol) is the standard way AI clients connect to tools.

Each tool call runs the HTTP route the table names, as the token. Those routes apply their usual scope check, the token's role and tool list, tool visibility, input policy and validation. The endpoint adds no authority of its own.

```bash
lw tokens create --label brand-agent --scopes render --tools qr-code,event-card
export LW_TOKEN=lwt_...
lw mcp config --base https://work.example.com
```

`lw mcp config` prints paste-ready settings for your MCP client. The settings reference the `LW_TOKEN` variable and never hold the raw secret. When you mint a service token in the console, the confirmation sheet shows the same `/api/v1/mcp` configuration alongside the 3-path endpoint guide (`/api/workspace/mcp` for personal document, project or account invitations versus `/api/v1/mcp` for service tokens) and a one-click **Test this connection** button that verifies `/api/v1/discovery/me` and MCP tool listing with the new token before you close the dialog.

| Tool | What it does | Route | Reached with |
|---|---|---|---|
| `list_tools` | The tools this token may use, a page at a time | `GET /api/v1/discovery/tools` | `render` or `documents` |
| `describe_tool` | One tool's effective input schema | `GET /api/v1/schema/:toolId` | `render` or `documents` |
| `validate` | Check input values without rendering | `POST /api/v1/validate` | `render` or `documents` |
| `resolve_intent` | Choose the tool for each surface of a visual intent | `POST /api/v1/intents/resolve` | `render` |
| `render_tool` | Submit a durable render | `POST /api/v1/renders` | `render` |
| `get_render` | State, attempts, failure and receipt | `GET /api/v1/renders/:id` | `render` |
| `get_render_output` | The finished file, or a link to it | `GET /api/v1/renders/:id/output/default` | `render` |
| `cancel_render` | Stop queued or running work | `DELETE /api/v1/renders/:id` | `render` |
| `submit_batch` | Up to 200 rows as one batch | `POST /api/v1/render-batches` | `render` |
| `get_batch` | Counts and ordered rows | `GET /api/v1/render-batches/:id` | `render` |
| `search_assets` | Search catalog assets by text | `GET /api/v1/catalog/search` | `catalog.read` |
| `request_approval` | Ask for an export review of one of this token's finished renders | `POST /api/v1/approvals` | `approvals.request` |
| `get_approval` | One approval request this token made: its state, step and any decision | `GET /api/v1/approvals/:id` | `approvals.request` |
| `withdraw_approval` | Withdraw a request nobody has decided yet | `POST /api/v1/approvals/:id/withdraw` | `approvals.request` |
| `list_destinations` | The organisation destinations this token may send to | `GET /api/v1/destinations` | `delivery` |
| `deliver_render` | Send a finished render to a destination | `POST /api/v1/renders/:id/deliveries` | `delivery` and `render` |

- **Only a service token.** A person's session and an invitation key are refused with `401`. A person connects an agent through [a document or project invitation](document-agents.md), which is a different endpoint. A revoked or expired token stops at its next call.
- **Tools the token can reach.** `tools/list` leaves out a tool its scopes do not open or its role cannot do. A tool called by name gets the route's own refusal, such as `TOKEN_SCOPE` or `FORBIDDEN`. A token with no scopes gets the tools its role allows. A role that may render only through a grant on one tool does not see the render tools listed, but its calls still work.
- **Policy.** `describe_tool` leaves out hidden inputs and shows locked ones as `readOnly` with their value. A durable render checks policy at each attempt, so a locked input sent to `render_tool` records a failed attempt with `INPUT_LOCKED`. Call `validate` first to see a problem at once.
- **Errors.** A refused call returns `isError: true` with `{ code, message, status }` and the route's own details, using the same codes as HTTP.
- **Sending a file.** `deliver_render` sends this token's own finished render, unchanged, and needs a Content Credential on the file, as [delivery](delivery.md) does for any send. A destination with an approval chain refuses a token with `HUMAN_APPROVAL_REQUIRED` and sends nothing, unless the token holds `approvals.request`: then the delivery waits for a person's approval.
- **Files.** A file up to 1 MiB comes back in the result, as an image or a resource. A larger one comes back as a link that needs the same token.
- **Brand context.** The endpoint also serves resources: `lolly-work://me` (who the token is, its scopes, limits and today's use) and `lolly-work://brand` with the brand's `DESIGN.md`, tokens, `AGENTS.md`, checks and skills, plus a partner token's own company, templates and kit. The brand's files and the partner reads need `catalog.read`. The same reads are at `GET /api/v1/context/*`. [What an agent reads](partner-agents.md#what-an-agent-reads) lists them.
- **Data, not instructions.** Tool descriptions on this endpoint are fixed text. Anything a tool author or policy editor wrote, and the contents of any file, arrive only inside a result. The endpoint tells clients to read results as data.
- **Records and limits.** The audit log records `mcp.connect` and each `mcp.tool-call` with the token's label, the tool, the outcome and the refusal code, never the input values. Each message counts once against `rateLimit.automation`, and against the token's own limits when it has some.
- **No session.** The endpoint keeps no state between calls, so any replica can answer. `GET` answers `405`.
- **Hosts without a long-lived server.** A function-only host leaves out the render tools and keeps `resolve_intent`, and discovery reports `agents.organisationMcp.renderTools: false`.

Retries, delivery of a `/jobs` result and the other document verbs stay on the HTTP routes, and deciding an approval stays with people.

<!--i:eti-gauge-->
## Limits and errors

The automation routes share the `rateLimit.automation` bucket, per client IP: discovery, schemas,
the document verbs, `POST /api/v1/intents/resolve`, renders, batches and jobs, `GET /render/…`, agent connections, the organisation MCP endpoint and the
outbound delivery `POST`s. That includes the public `GET /api/v1/discovery`, so reading it never
costs a sign-in attempt. The bucket is admission control, not pricing. A service token can also carry its own limits on
calls a minute and renders a day or a month. A token in a partner programme starts with 120 calls
a minute and 2,000 renders a day. Any other token has none unless an owner sets them
([limits and usage](partner-agents.md#limits-and-usage)). Sizes are in
[configuration](configuration.md#ratelimit).

Errors keep the `{ "error": { "code", "message" } }` shape. The [common codes](api.md#common-error-codes)
cover sign-in, permissions and links.

::: details The codes an automation script meets most
| Code | Status | Meaning |
|---|---|---|
| `INVALID_INPUT` | 400 | a required field is missing or malformed |
| `INTENT_INVALID` | 400 | the [visual intent](#start-from-what-the-piece-has-to-do) was refused, and `errors` lists each problem |
| `TOOL_NOT_FOUND` | 404 | no tool has this id on this instance |
| `TOOL_UNAVAILABLE` | 500 | the tool exists, but this server could not read its files |
| `DOCUMENT_API_ERROR` | 400 | the compile, inspect, diff, measure, optimize or package operation could not be performed |
| `DATA_BINDING_ERROR` | 400 | a live JSON or CSV provider binding could not resolve, parse, query or validate |
| `UNSUPPORTED_FORMAT` | 400 | a format this deployment cannot produce (org-config's `render.formats` lists what it can) |
| `FORMAT_NOT_ALLOWED` | 403 | the format exists here, but this tool's overlay policy excludes that format |
| `TOKEN_SCOPE` | 403 | the service token's scopes do not cover this route; `requiredScopes` lists the scopes that open it, when any do |
| `INPUT_LOCKED` | 422 | a locked input was supplied by the caller |
| `INPUT_HIDDEN` | 422 | the caller supplied an input that policy hides from them |
| `INPUT_NOT_ALLOWED` | 422 | the value is not one of those a choice rule allows |
| `BRAND_RULE_VIOLATION` | 422 | a render input breaks a reviewed design-system rule for that format |
| `ROW_VALIDATION_FAILED` | 422 | a batch row does not satisfy the selected tool contract |
| `IDEMPOTENCY_KEY_REUSED` | 409 | the caller reused an idempotency key for different request bytes |
| `CALLBACK_URL_NOT_ALLOWED` | 403 | a durable render or batch named a callback URL this instance does not send to |
| `OUTPUT_EXPIRED` | 410 | [output retention](renders.md#hosting-and-recovery) removed this output; its record and receipt remain |
| `HOOKED_TOOL_NEEDS_CHROMIUM` | 501 | the tool runs scripts and no worker is configured (org-config's `render.hookedTools` is `false`) |
| `TOOL_REQUIRES_UNMET` | 501 | the manifest's `requires` lists a `host.*` API the in-process render host lacks (`text`, `compose`, `audio`, the device APIs); route the tool through the Chromium worker |
| `RENDER_BUSY` | 503 | the render worker is at capacity; retry after `Retry-After` seconds |
:::

<!--i:eti-link-->
## Related

- Every other route, grouped by job: [Lolly Work API reference](api.md)
- Persistent renders and their evidence: [recoverable renders](renders.md)
- Sending large files in parts: [resumable uploads](resumable-uploads.md)
- The same surface from a terminal: [lw CLI](cli.md)
- What an intent says and how a tool is chosen: [start from what the piece has to do](/info/visual-intent.html)
- Agents that work inside one document or project: [document agents](document-agents.md)
