# `lw` CLI: administer Lolly Work

`lw` runs a Lolly Work instance from a terminal: people and invitations, asset sources, the
catalog, renders and delivery, audit and governance. It calls the same API as the console, so
anything an admin does in the console can go in a script. To render artwork, use the `lolly`
command ([the Lolly CLI](https://lolly.tools/info/build/cli.html)).

<!--i:eti-keyboard-->
## Install and sign in

Run `lw` from a Lolly Work checkout as `pnpm run cli <args>` or `node cli/lw.ts`. Run `npm link`
once in the checkout to get the plain `lw` the examples use.

::: note Run `lw` from a checkout
`lw` is not in the container image or the Helm pod. You cannot run `lw` inside the deployment.
:::

```bash
export LW_BASE=https://lolly.example.com    # or pass --base <url>
lw login                                    # device code: confirm it in a signed-in browser
lw summary
lw --json audit head                        # machine output
```

Plain `lw login` prints a short code and the instance's `/activate` URL. Open that URL in a
browser where you are signed in, type the code and approve. The CLI collects a session on its
next poll. Codes are database rows, so any replica can answer and the flow works on every
deployment. The session is stored at `~/.config/lolly-work/session` (mode 0600).

```bash
lw login --cookie 'lw_session=…'            # paste a browser session (works everywhere)
lw login --email admin@example.test         # the dev provider (dev.enabled only)
```

<!--i:eti-map-pin-->
## Command map

| You want to | Commands | More |
|---|---|---|
| See who you are, what is connected and whether the audit chain is intact | `whoami`, `summary`, `fleet`, `instance`, `links`, `audit`, `preview` | [Reading](#reading) |
| Host the signed instance pack | `instance pack`, `instance pack-rm` | [Hosting the instance pack](#hosting-the-instance-pack) |
| Let people sign in | `invite` / `invites` (`add`, `ls`, `rm`) | [Invitations](#invitations) |
| Give automation its own identity | `tokens` | [Service tokens](#service-tokens) |
| Connect an agent with a service token | `mcp config` | [MCP settings](#mcp-settings) |
| Choose the tool for a visual intent | `intent resolve` | [Visual intents](#visual-intents) |
| Render and recover renders | `renders`, `render-batches` | [Recoverable renders](#recoverable-renders) |
| See approval requests and get a reviewed file | `approvals`, `approvals artifact` | [Approval files](#approval-files) |
| Publish or remove a hosted brand page | `brand-pages` (`publish`, `list`, `history`, `unpublish`) | [Brand pages](#brand-pages) |
| Move off a hosted render API | `render-api` (`inventory`, `sample`, `check`, `compare`) | [Moving from a hosted render API](#moving-from-a-hosted-render-api) |
| Send finished files to a destination | `destinations`, `deliveries` | [Organization delivery](#organization-delivery) |
| Manage grants and policy as code | `grants`, `export`, `apply` | [Governance](#governance) |
| Provision people from an identity provider | `scim token` | [SCIM provisioning tokens](#scim-provisioning-tokens) |
| Apply retention and handle accounts | `retention run`, `users` | [Data lifecycle](#data-lifecycle) |
| Connect and leave asset sources | `providers` | [Catalog providers](#catalog-providers) |
| Add and review catalog assets | `catalog submit`, `catalog queue`, `catalog approve`, `catalog return` | [Catalog submit](#catalog-submit) |
| Send a large file | `upload` | [Resumable uploads](#resumable-uploads) |
| Edit metadata, collections and versions | `catalog fields`, `catalog meta`, `catalog collection`, `catalog versions` | [Org-defined metadata](#org-defined-metadata) |
| Post a message to members | `msg send` | [Messaging](#messaging) |
| Review design-system sources or a project | `brand`, `projects transfer-preview` | [Design-system sources](#design-system-sources-and-project-transfer) |
| Run database and signing setup | `migrate`, `audit retire-key`, `c2pa init` | [Local infrastructure](#local-infrastructure-commands) |
| Run partner programmes: companies, people, domains, folders, templates and licences | `programmes`, `companies`, `people`, `domains`, `folders`, `templates`, `catalog rights` | [Partner programmes](partner-programmes.md) |
| Put a CDN in front of the instance | `edge` | [Put a CDN in front of Lolly Work](edge-cdn.md) |

<!--i:eti-eye-->
## Reading

```bash
lw whoami
lw summary            # telemetry rollups
lw fleet              # which shells/engines are connected (and this deploy's engine pin)
lw fleet installs     # registered installs - devices that spoke install/<id> while signed in
lw instance           # the public instance manifest - what a fresh app reads first
lw links [--all]
lw links revoke <id>
lw audit verify       # exits 2 if the chain is broken
lw audit head         # seq · hash · count · intact  (exits 2 if broken)
                      # "intact (N rows signed with a retired key before …)" after a rotation
lw preview --groups marketing,contractors   # what such a member receives
```

`lw links create <toolId> [key=value …]` mints a link to a render of that tool with those
params. `--kind` is `embed` (the default), `share` or `download`; `--format` and `--hours <n>`
set the format and the lifetime. `--open` lets recipients change the params. Each new set renders
a new asset within the tool's policy. An open link needs
`export.server` for the tool as well as `link.create` ([open links](api.md#share-links)).

```bash
lw links create qr-code url=https://example.com --kind share --open
```

<!--i:eti-package-->
## Hosting the instance pack

```bash
lw instance pack dist-packs/acme.lolly   # host the signed pack (owner) - served at /connect/pack.lolly
lw instance pack-rm                      # stop hosting it
```

The pack is built in the OSS repo (`node scripts/build-instance-pack.ts --brand <name>
--keyfile …`) with this deployment as its instance base. The upload refuses a pack that
points anywhere else. An unsigned pack is hosted but labelled dev-only, and a key-pinned
app build will refuse that engine version.

Lolly Work stores the pack as signed bytes. It does not parse, rewrite or filter
`tokens.json`. The shell-reserved `lolly.foundation` and `lolly.ui` namespaces, including
aliases between them, download exactly as the OSS builder produced them.

<!--i:eti-mail-->
## Invitations

```bash
lw invites add ana@example.com bo@example.com --group team --group brand   # `lw invite` is an alias
lw invites add cy@partner.example --expires 2026-11-01T00:00:00Z
lw invites                    # open invitations (`ls` or `list` is optional): id, email, status, groups, expiry
lw invites ls --all           # revoked ones too
lw invites rm <id>            # revoke (`revoke` is an alias)
```

One link that many people create an account through
([invite links](invitations.md#one-link-for-many-people)):

```bash
lw invite link create --name "Design team" --max 25 --days 14 --group design
lw invite link ls             # links that still work (--all adds ended ones and ones turned off)
lw invite link set <id> --max 40 --days 30   # --max none removes the maximum; the address stays the same
lw invite link off <id>       # turn a link off; people who joined keep their accounts
```

These commands need a person's sign-in (`lw login`). A service token cannot make invite links.

`lw invites add` prints each address as one of:

- `invited`: a new invitation;
- `existing`: the address keeps its one active invitation, unchanged;
- `applied`: with `--group`, the address already belongs to an account, which joins the
  groups now;
- `refused`, with a reason: `self`, `account-disabled` or `owner-only` for an existing
  account, `invites-not-allowed` or `domain-not-allowed` for a new address that
  `policy.invites` does not allow.

It then prints the sign-in address to share. Nothing is emailed. `--group` repeats or takes a
comma-separated list. An invited person joins the groups at their first sign-in. Groups must
already exist as local groups, and the caller also needs `grant.edit`. See
[identity](identity.md#who-may-sign-in).

<!--i:eti-lock-->
## Service tokens

```bash
lw tokens create --label ci --scopes render,files --tools qr-code   # owner; the secret prints once - store it now
lw tokens create --label sync --role admin  # no scopes: all that the role can reach
lw tokens                                   # list (label, role, scopes, tools, last used, revoked)
lw tokens revoke <id>
LW_TOKEN=lwt_… lw export --out governance.json    # any command, authenticated as the automation
```

A token outranks a stored session cookie when both are present. Automation never acts as
whoever last signed in on the machine. Tokens drive the action-gated API (export/apply,
providers, fleet, audit). The member-workflow commands refuse them. A scoped token reaches only
what its scopes open, and other commands answer `403 TOKEN_SCOPE`. The scopes are in the
[automation guide](automation-api.md#before-you-start-a-token-and-a-permission).

`--scopes` without `--role` gives the token the `automation` role. That role gives what the
scopes need and none of an admin's other authority, and it always needs scopes. A `--tools`
list needs the `render` or `documents` scope. `--days <n>` sets the lifetime.
`lw tokens limits <id>` shows a token's calls a minute and renders a day and a month.
`--calls-per-minute`, `--renders-per-day` and `--renders-per-month` set each to a number,
`none` or `default`. With `--programme <id>`, `create`, `revoke`, `limits` and the list act on
a partner programme's agent tokens ([partners' agents](partner-agents.md)).

<!--i:eti-sparkles-->
## MCP settings

```bash
lw mcp config --base https://work.example.com
lw mcp config --name brand --token-env WORK_TOKEN --json
```

This prints settings for an MCP client to reach the [organisation MCP endpoint](automation-api.md#connect-an-agent-over-mcp). The command makes no request. The settings name an environment variable (`LW_TOKEN` unless you pass `--token-env`) and never include the token.

<!--i:eti-pin-->
## Visual intents

```bash
lw intent resolve intent.json
lw intent resolve - --json < intent.json
```

This sends a [visual intent](/info/visual-intent.html) to [`POST /api/v1/intents/resolve`](automation-api.md#start-from-what-the-piece-has-to-do) and prints the tool chosen for each surface, what is missing and what went unused. It renders nothing. It exits `0` when every surface is ready and `4` otherwise, with the full answer in both cases. The answer covers only the tools this caller can render on this instance. A refused request exits `1`.

<!--i:eti-refresh-->
## Recoverable renders

```bash
lw renders submit render.json --idempotency-key campaign-v1 --json
lw renders list --json
lw renders show <renderId> --json
lw renders output <renderId> --out artwork.svg
lw renders evidence <renderId> --out evidence.json
lw renders cancel <renderId>
lw renders retry <renderId> --idempotency-key campaign-v1-retry
lw renders deliver <renderId> --destination <id> --name "Launch poster" --idempotency-key poster-v1
```

The [render resource guide](renders.md) explains the request JSON, persisted
status, restart recovery and retained output. Retrying creates a new resource
linked to the original. Output and evidence downloads need an explicit file
path. [Execution evidence](renders.md#execution-evidence) records observed source,
context and asset digests with explicit coverage limits. For new outputs the
evidence file also has the [render identity](renders.md#render-identity). Add
`--callback-url <url>` to `submit` to [be told when it finishes](renders.md#be-told-when-a-render-finishes).
`deliver` sends the finished output to an [organisation destination](delivery.md#delivering-an-automation-output).

For many rows, each with its own recovery and output receipt:

```bash
lw render-batches submit batch.json --idempotency-key campaign-v1 --json
lw render-batches show <batchId> --json
lw render-batches manifest <batchId> --out manifest.json
lw render-batches archive <batchId> --out outputs.zip
lw render-batches cancel <batchId>
lw render-batches retry <batchId> --idempotency-key campaign-v1-retry --json
```

The [batch guide](renders.md#batches-with-durable-rows) defines shared inputs and
row keys. Retry creates a new parent and replaces only unsuccessful rows.
Successful children keep their original output. `archive` downloads a finished
batch as one ZIP with a manifest of every row. To download one child, use
`lw renders output <childRenderId> --out <file>`. A request file can name a data
source with [`bind`](renders.md#fill-the-rows-from-a-data-source) in place of `rows`,
and `submit` takes `--callback-url <url>` here too.

<!--i:eti-stamp-->
## Approval files

```bash
lw approvals                                # your requests and inbox
lw approvals artifact <id> --out card.png   # the file an export review carries
lw approvals artifact <id> --out card.png --reviewed   # the bytes as reviewed
```

`artifact` works for an eligible reviewer, for someone who acted on the request and for the
requester once the request is approved. It checks the whole file against its recorded digest before
writing anything. It prints whether the approval is recorded in that file. These commands need a
person's session from `lw login`. A service token cannot read approvals, because a decision about
a file is a person's act. Decide in the console, where the file is on screen. See [review an exported file](approvals.md#review-an-exported-file).

<!--i:eti-globe-->
## Brand pages

`lw brand-pages` puts a brand page folder at a public address on this instance. [Host a brand page](design-system-administration.md#host-a-brand-page) has the details.

```bash
lw brand-pages publish ./brand-page               # check the folder here, then send and publish the page
lw brand-pages list
lw brand-pages history <id>
lw brand-pages unpublish <id> [--remove-files]    # the address then answers 410
```

`publish` checks the digests here first and sends only the files `brand.json` lists. A link in the folder is refused. After an interruption, run the same command again to send only the missing parts. With a chain set, the revision waits for a person's approval, and only a person can publish.

<!--i:eti-folder-move-->
## Moving from a hosted render API

`lw render-api` reads a Bannerbear or Placid account, keeps references, checks a mapping and measures a
render against a reference. [Move from a hosted render API](move-from-render-api.md) has the stages.

::: warning `sample` spends vendor credits
`sample` spends credits on your vendor account and refuses to run without `--spend-credits`.
:::

```bash
lw render-api inventory --from placid --token-env PLACID_KEY --out ./move
lw render-api sample --from placid --template <id> --token-env PLACID_KEY --values request.json --out ./refs --spend-credits
lw render-api check --mapping mapping.json
lw render-api compare --from placid --mapping mapping.json --template <id> --reference ./refs/<id>.png --values request.json
```

`inventory` and `sample` need no Work server.

A vendor key is read from the variable given to `--token-env` and is never
printed. `check` and `compare` exit `2` when a template cannot run or a render differs.

<!--i:eti-external-link-->
## Organization delivery

```bash
lw destinations
lw deliveries
lw deliveries show <deliveryId>
lw deliveries retry <deliveryId>
lw deliveries publish <completedRenderJobId> \
  --destination campaign-archive --name "Launch poster" \
  --idempotency-key campaign-42-poster-v1
```

`destinations` prints only the safe descriptors available to the current principal: label,
kind, formats, byte ceiling and public/private result visibility. It cannot read or edit an
endpoint, bucket, prefix or credential. `deliveries publish` sends a job id and a destination id,
not the output bytes. Lolly Work reads that principal's retained render result, checks its digest
and Content Credential again and records the relationship on the receipt. An optional `--format`
must equal the completed render's format. It never converts or overrides the format. See
[outbound delivery](delivery.md).

<!--i:eti-shield-check-->
## Governance

```bash
lw grants list
lw grants add <principal> <action> [<resource>] --effect allow|deny
lw grants rm  <principal> <action> [<resource>] --effect allow|deny

lw export [--out governance.json]           # canonical governance document
lw apply governance.json [--dry-run] [--prune]
```

`apply` prints a per-category diff (`+create ~update -delete (=unchanged)`) and the document
hash. `--dry-run` changes nothing; `--prune` also deletes store-only entries. See
[governance](governance.md).

<!--i:eti-user-check-->
## SCIM provisioning tokens

```bash
lw scim token create --idp keycloak   # prints the secret ONCE - paste it into the IdP connector
lw scim token list                    # metadata only; never the secret
lw scim token revoke <id>
```

Owner-only (`scim.manage`).

::: warning Copy the secret at once
The secret is stored only as its hash and cannot be recovered. You can copy the bearer only
when you mint the token.
:::

The IdP then drives `/scim/v2` with that bearer. See
[SCIM provisioning](enterprise-identity.md#scim-provisioning).

<!--i:eti-trash-->
## Data lifecycle

```bash
lw retention run            # apply the stated retention policy now (trims telemetry + audit, purges old deleted documents, sweeps expired uploads, removes approval files past retention)
lw users erase <id>         # erasure: delete the person's row + de-attribute their telemetry
```

Account offboarding and subject export have their own commands, all owner-only and
documented in [account lifecycle](account-lifecycle.md):

```bash
lw users erase-preview <id>       # read-only reference counts and erasure scope
lw users subject-export <id>      # one bounded page of the account's metadata (--category, --cursor, --limit)
lw users offboard-preview <id>    # direct issuance counts and what remains to review
lw users offboard <id>            # disable, end sessions, revoke direct issuance (content is kept)
```

`retention run` also runs daily on a long-lived server. On serverless, run it from cron with a
service token (`LW_TOKEN=… lw retention run`). It also removes unfinished project-file uploads
more than an hour past their expiry and expired [scoped uploads](#resumable-uploads), and
reports the count as `swept`. A long-lived server removes those at boot and daily, even with no
retention policy. `users erase` is owner-only and answers a data-subject request. The person's
projects must be archived first. The audit chain keeps the opaque user id; the erasure removes
the mapping from that id to a person. See [operations](operations.md).

<!--i:eti-link-->
## Catalog providers

```bash
lw providers list
lw providers preview --kind <kind> [--options '{…}'] [--mapping '{…}'] [--exposure '{…}'] [--json]
lw providers preview --kind <kind> --shape [--remote-id <id>] [--json]
lw providers add <id> --kind <kind> --label "…" \
    [--options '{…}'] [--mapping '{…}'] [--exposure '{…}']
lw providers credential <id> [--expires 2026-12-01]   # prompts, hidden - never argv; --expires states the vendor's schedule
lw providers auth <id>            # the OAuth kinds with a registered consent flow
lw providers enable|disable <id>  # owner-only
lw providers sync|health <id>
lw providers drift <id>
lw providers materialize <id> [--remote-id <id> | --section <name>]
lw providers cutover <id>         # owner-only
lw providers publish <id> --in <export-file> [--name <name>]   # owner-grantable publish-out
lw providers rm <id>
```

[Connect an asset source](providers/README.md) lists every kind, what each supports, how to
connect one and how to read a preview. The first-connection walkthrough is
[install section 9](install.md#9-connect-a-source). The catalog side is in [catalog](catalog.md).

- **`preview`** builds a temporary source from the flags, checks its health, maps up to ten
  files and discards the record. No id is needed or created. The credential prompt is hidden
  even for a dry run. `--json` prints the raw response, and exit code `2` means the health
  check failed.
- **`preview --shape`** returns no sample. It reports the call the driver made, and the field
  labels and value types the service returned, compared with what the driver reads. It never
  reports a value. `--remote-id <id>` adds a report on the per-file detail call.
  [Check a source on your own tenant](providers/tenant-check.md#read-the-shape-report) explains
  the report.
- **`credential --expires`** records the vendor's expiry date. `lw providers list` warns from
  14 days before that date.
- **`drift`** compares each materialized copy with the source's current change stamp. It is the
  recurring check during an exit ([Leave a DAM](offboarding.md)). It is read-only, so it is
  safe on a schedule.

::: details Reading drift output
```bash
$ lw providers drift acme-canto
acme-canto: 2 drifted of 118 compared (118 materialized asset(s) in all)
  image:AB12C                  was 2026-06-01T00:00:00.000Z  now 2026-08-01T12:00:00.000Z  inst/9f2c…
  image:DE34F                  was 2026-05-04T09:11:00.000Z  now 2026-08-14T16:02:00.000Z  inst/1ab7…
never materialized (3): image:GH56I, image:JK78L, video:MN90P
remedy: lw providers materialize acme-canto --remote-id <remoteId> - idempotent per (provider, remoteId), so a re-run resumes rather than duplicates.
```

It compares the `sourceUpdatedAt` stamped on each copy with the `updatedAt` the source has
now. A copy taken when the source had no timestamp is compared with its `materializedAt`
instead. It stores nothing and re-materializes nothing.

`compared` counts only the copies that could be compared. Every other copy is counted and
printed under its own reason:

```text
not compared: 4 copy(ies) whose upstream record carries no change stamp the driver can read - check this kind's UPDATED_AT_KEYS against its live-verify runbook.
not compared: 2 copy(ies) whose change stamp would not parse as a date (shape NNNNNNNNNN) - drift detection is inoperative for those until the driver reads that format.
not compared: 1 copy(ies) whose remote id is no longer in the listing at all.
read with care: 3 comparison(s) used a stamp that names no timezone (shape NN/NN/NNNN NN:NN) - it was read in THIS server's timezone, so those answers can be off by its UTC offset.
```

The stamp **shapes** are printed, never the stamps. Digits become `N` and letters `A`:
`NNNNNNNNNN` is an epoch integer, `NN/NN/NNNN NN:NN` a local date and time with no zone. A
line gives the format for a driver fix without leaking an upstream value.
:::

<!--i:eti-file-plus-->
## Catalog submit

Add a local file to this instance's catalog and work the review queue
([catalog](catalog.md#submitting-an-asset)):

```bash
lw catalog submit ./hero.png --name "Campaign Hero" [--tags campaign,hero] [--type icon] \
                             [--groups design] [--label "Q4 hero"]
lw catalog queue [--all]
lw catalog edit    inst/ab12cd34 --name "Campaign Hero 2026" --tags campaign,hero
lw catalog approve inst/ab12cd34
lw catalog return  inst/ab12cd34 --body "wrong logo lockup"
```

`submit` needs the `catalog.submit` action, which the author role has. With no
`policy.submit.chain` configured, the asset is live on return. With a chain, the command prints the
state as `submitted` and waits for `approve` or `return`. Identical bytes are reported as a
duplicate and nothing is stored a second time:

```text
already in the catalog as inst/ab12cd34 (identical bytes; nothing stored)
```

`queue` lists what is waiting, tagged `mine` for your own submissions or `inbox` for ones your
groups may act on. `--all` includes what has already been published or returned. `edit`
corrects a pending submission's declared metadata before it goes out: name, type, tags,
description and the org's own fields. It never changes the bytes or the exposure. Each edit is
audited with its before and after. `approve` and `return` go through the approvals engine, so
you cannot decide your own submission.

<!--i:eti-upload-->
## Resumable uploads

Send a large file in 1 MiB parts that survive a dropped connection or a restart
([resumable uploads](resumable-uploads.md)):

```bash
lw upload ./keynote.mp4 --project prj_ab12        # a shared file in a project (signed in as a person)
lw upload ./master.tif --scope catalog-submission  # an original to submit to the catalog
lw upload ./brochure.pdf --scope automation-input  # bytes for /api/v1/inspect or /api/v1/optimize
lw upload ./photo.jpg --scope file                 # a file reference you can also read back
```

`--name` sets the file name (the file's own by default) and `--content-type` its media type
(guessed from the extension by default). The command reads the file one part at a time and
keeps the upload id under `~/.config/lolly-work/uploads/` until the upload finishes. If the
upload stops, run the same command again. It asks which parts arrived and sends only the rest.
An upload left for more than 15 minutes expires, and the next run starts it again. A scoped
upload prints the id and checksum to name it by, for example
`POST /api/v1/catalog/submit?name=…&uploadId=…&checksum=…`. A service token (`LW_TOKEN`) may
use `--scope`. A project file needs a signed-in person. `--scope` needs an instance that turns
on `policy.uploads.enabled`. Until then the command answers `uploads are off`.

<!--i:eti-tag-->
## Org-defined metadata

The fields an org defines for itself, on assets it already serves
([catalog](catalog.md#org-defined-metadata)):

```bash
lw catalog fields                                            # what this instance defines
lw catalog meta lolly/logo/primary --field region=EMEA --field campaign="Autumn Launch"
lw catalog meta inst/ab12cd34 --field region= --name "Campaign Hero 2026" --tags campaign,hero
```

`--field` repeats and takes `fieldId=value`. An empty value (`--field region=`) clears the
field. `meta` needs `catalog.edit`. `--name`, `--tags` and `--label` apply only to an
instance-owned `inst/*` asset. A federated asset keeps its source's name, and a pack asset is a
file on disk. `--field` applies to any asset you can see. Defining the fields needs
`policy.edit` and belongs to the governance document
([governance](governance.md#policy-as-code)), not to this command.

<!--i:eti-layers-->
## Collections

Named, ordered, group-visible sets of catalog assets
([catalog](catalog.md#collections)):

```bash
lw catalog collections                                       # every set, with its size and audience
lw catalog collection launch-kit --name "Launch kit" \
    --members inst/ab12cd34,ext/brandfolder/a1,lolly/logo/mono \
    --groups design,sales --label "Everything for the spring launch."
lw catalog collection launch-kit --members inst/ab12cd34      # replaces the member list whole
lw catalog collection launch-kit --rm
```

`--members` is comma-separated and **the order you type is the order the set keeps**. A new list
replaces the old one instead of appending, so the command is idempotent. `--groups`
takes group names or `*` for everyone, and `--label` is the description. Both need
`catalog.collection.manage`, and a save is refused if it lists an asset you cannot see.

<!--i:eti-history-->
## Versions and supersession

New bytes for an asset that is already in the catalog, and the two moves that change what it
serves ([catalog](catalog.md#versions)):

```bash
lw catalog submit ./hero-2027.png --asset inst/ab12cd34 --note "reshot in studio"
lw catalog versions inst/ab12cd34        # the history, newest first; * marks what serves
lw catalog rollback inst/ab12cd34 1      # point the head at version 1
lw catalog version-rm inst/ab12cd34 2    # delete a stored version (never the served one)
lw catalog supersede inst/ab12cd34 inst/ef56ab78    # retire in favour of another asset
lw catalog supersede inst/ab12cd34 --rm             # and undo that
```

`--asset` makes `submit` add a new version of that asset. The id and URL stay the same, and
the prior bytes stay readable at `?v=N`. It needs `catalog.edit` and refuses the descriptive
flags; use `lw catalog meta` for those. `version-rm` answers `409` for the served version and
for a held asset. `supersede` writes `replacedBy`, which advises consumers and is not a
takedown.

<!--i:eti-megaphone-->
## Messaging

```bash
lw msg send --title "Update by Aug 15" \
    [--body "…"] [--kind …] [--severity action] \
    [--groups marketing,legal] [--shells tauri] [--max-engine 1.52.99] \
    [--starts 2026-12-07T09:00:00Z] [--ends 2026-12-14T17:00:00+01:00]
```

`--starts` is when the message begins to show and `--ends` when it stops. Each takes a date and
time with its zone (`Z` or an offset), so the moment is the same wherever `lw` runs. `lw` refuses an
`--ends` in the past or not later than `--starts`.

::: warning A sent message cannot be ended
Set `--ends` to give a message its last day.
:::

<!--i:eti-palette-->
## Design-system sources and project transfer

```bash
lw brand                                             # design-system sources and your permissions
lw brand preview <action> <source-id> [--replacement <id>] > review.json   # review an impact as JSON
lw brand apply review.json                           # apply that reviewed revision
lw projects transfer-preview <id> [--json] [--out file.json]   # read-only project inventory
```

See [design-system administration](design-system-administration.md#review-and-apply) and
[project transfer preview](project-portability.md).

<!--i:eti-cpu-->
## Local infrastructure commands

These talk to something other than the API base:

```bash
lw migrate [--check]          # needs a local DATABASE_URL; --check exits 1 if pending
lw audit retire-key --reason "secret rotation 2026-10-04" [--expect-head <seq>:<hash>] [--dry-run]   # needs DATABASE_URL and LW_SESSION_SECRET
lw c2pa init [--org "Acme"] [--out ./c2pa] [--days 365]
```

`lw audit retire-key` records a retired-key boundary in the audit log after
`LW_SESSION_SECRET` was rotated. Rows signed under the old value then read as retired, not as
a broken chain. It runs with the server's own environment. The container image includes it as
`node scripts/audit-retire-key.ts`. Pass the head you recorded before the rotation with
`--expect-head`. It refuses (exit 2, nothing written) when the rows do not look like a key
change. `--allow-interleaved` and `--no-witness` override two of those checks, and the audit
boundary records the rotation. See [audit](audit.md#rotating-the-session-secret).

`lw c2pa init` mints a self-contained signing identity (root + leaf) so exports can be signed
without a corporate PKI. It prints what to configure where. If you have a corporate CA, skip
this command and use your own chain. See [c2pa](c2pa.md).

<!--i:eti-sliders-->
## Global flags

| Flag | Meaning |
|---|---|
| `--base <url>` / `LW_BASE` | which deploy to talk to (default `http://localhost:8787`) |
| `--token <token>` / `LW_TOKEN` | act as a [service token](#service-tokens); takes precedence over a stored session |
| `--json` | machine-readable output |

Exit codes: `1` on any API error or usage mistake (including `migrate --check` with a
pending schema), and `2` for a broken audit chain or a failing provider health check. Both
work as monitoring checks.

A few commands add their own: `intent resolve` exits `4` when a surface is not ready,
`render-api check` and `compare` exit `2` when a template cannot run or a render differs,
and `audit retire-key` exits `2` when it refuses.
