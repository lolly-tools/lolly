# Telemetry and dashboards

Lolly Work can count what people do in Lolly so admins can see which tools are used and what gets
exported. It never records what anyone typed or made: each event has a short, fixed list of
labels, such as a tool id or a file format.

::: note Which apps send counts
The web, desktop and mobile apps send them from the first Lolly release after 1.3.1, while a member
is signed in. An older app sends none, and so do the command line and the terminal app. The audit
log, the activity feed's audit half and the Fleet view do not depend on these events.
:::

Whether an event identifies the person is your choice. With the defaults (`telemetry: "standard"`,
`telemetryAttribution: "opt-in"`), events stay anonymous until that person agrees in
**Settings → Workspace**. Set `telemetry: "aggregate"` to never store a name, or `"off"` to store nothing at
all.

::: figure work-telemetry-ingest
Every event passes the same checks at ingest, in this order, before anything is written.
:::

<!--i:eti-shield-check-->
## The rules at the door

Lolly Work enforces three rules when an event arrives, not later in the query layer, where a mistake
would already have stored the data:

1. **No input values, ever.** Each event type has a closed allowlist of labels; anything else is
   dropped before storage. A surviving value is coerced to a string, and one longer than 200
   characters is dropped, so a label cannot carry content.
2. **Attribution applies at ingest.** Below `standard`, or at `standard` with
   `telemetryAttribution: "opt-in"` when the person has not agreed, the user id is stripped.
   Those events are anonymous from the first byte.
3. **Only contact fields in a profile update.** `profile.update` keeps, in its `fields` label,
   only the names of eight contact fields: `firstname`, `lastname`, `email`, `phone`, `title`,
   `city`, `country` and `headshot`. Any other field name, such as a preference or a consent
   flag, is dropped; an update that changed none of the eight is stored with no `fields` label.

<!--i:eti-sliders-->
## Levels and consent

| Policy | What is stored |
|---|---|
| `telemetry: "off"` | nothing; ingest drops every event |
| `telemetry: "aggregate"` | events, never with a user id |
| `telemetry: "standard"`, `telemetryAttribution: "opt-in"` (the defaults) | events, with a user id only after that person agrees |
| `telemetry: "standard"`, `telemetryAttribution: "default"` | events with the user id |

Consent is per person. Lolly's apps ask with **Include my name with my usage counts** in
**Settings → Workspace**, which starts off. Lolly Work stores the answer and honours it when an event
arrives. The answer is not in the list of people, but the audit log records each change. With `telemetryAttribution: "default"` the same
place says that names are included and that the workspace chose this. A client of your own must ask
the person itself and pass the answer on through `POST /api/v1/telemetry/consent`. Before you
name everyone, check what your employment and data protection rules require. Both keys are in
[configuration](configuration.md#telemetry-activity-and-retention).

<!--i:eti-checklist-->
## What Lolly Work records from a sending client

| Event | Labels |
|---|---|
| `app.boot` | `shell`, `shellVersion`, `engine`, `platform` |
| `tool.open` | `toolId` |
| `session.save` | `toolId`, `projectId` |
| `render.export` | `toolId`, `format`, `destination`, `approved` |
| `link.create`, `link.visit` | `linkKind` |
| `catalog.asset-use` | `assetId` |
| `catalog.asset-download` | `assetId`, `via` (`direct` / `link` / `zip`) |
| `approval.requested` / `approved` / `rejected` | `chainId`, `step` |
| `profile.update` | `fields` (field names, from the eight contact fields above) |
| `collab.join` | `toolId` |
| `session.tool` | `toolId`, `seconds` |
| `session.shell` | `shell`, `seconds` |

Lolly's apps send `app.boot` (without `platform`), `tool.open`, `session.tool`, `session.shell`,
`session.save`, `render.export` (`destination` is `download`, `send` or `batch`),
`catalog.asset-use` and `catalog.asset-download` (`direct` or `zip`). The other events are there for
clients of your own; the audit log already records links, approvals and live sessions.

- One `session.tool` or `session.shell` is one stretch on screen of five seconds or more. Time in a
  hidden tab is not counted.
- A tool the person installed on their own device is counted without its id. Their uploads and the
  files of a team project are not counted as catalog assets.
- Work in a private live session is not counted as an export.
- Counts are sent about once a minute and when the app is hidden. They wait in memory only, so
  work done offline can be missing. Use the charts for trends, not as a record.

An unknown event id is dropped. `seconds` is a numeric label for
seat-utility rollups. No label in the list is free text, so the first rule holds
without anyone having to review what is sent.

Clients send events to `POST /api/v1/telemetry`, rate-limited per IP (`rateLimit.telemetry`, default
capacity 120, refill 4 a second).

<!--i:eti-gauge-->
## Dashboards

**Can I measure token savings here?** A render count alone cannot tell you what a model would have done. Compare two runs of the same brief. Use the model provider’s usage records for calls and retries. Count approved files and time spent on setup, corrections and review separately. Enter the totals as per-file averages in the [production calculator](/info/#savings). Leave personal information and project content out of the comparison.

The console turns these events, and the audit log, into four views. The routes behind them are
in the [API reference](api.md#telemetry-activity-audit-fleet-and-setup).

| View | Route | Action |
|---|---|---|
| Overview stats | `GET /api/v1/stats/overview` | `telemetry.view` |
| Rollup summary | `GET /api/v1/telemetry/summary` | `telemetry.view` |
| Activity feed | `GET /api/v1/activity` | `audit.export` |
| Fleet | `GET /api/v1/fleet` | `fleet.view` |

**Overview** leads with a role-aware "what needs me" panel, then popularity and export figures
over the last 14 days, with a data table under every chart.

![The admin console overview: 14-day activity, what needs attention, top tools and fleet](shots/overview-dashboard.svg)

**Activity** is one timeline over two existing records: the audit log (the authoritative "who
did what") and *attributed* usage telemetry, meaning only events that have a user id, so the
feed can show who acted. Nothing new is collected to build the feed. With telemetry off, or while
nobody has agreed to be named, the feed shows the audit log alone. It offers facets for category and actor.

![The activity feed: a linear, readable record where every noun links back](shots/activity-timeline.svg)

**Fleet** answers "which Lolly versions are talking to this deploy" from the `X-Lolly-Client`
header that Lolly's apps add to their requests, not from telemetry events: shell, shell version, engine version, platform, request counts and last seen. Publish
checks and upgrade nudges start there, and message targeting can then pick an audience by
groups, shell and engine-version range ([messages](api.md#approvals-and-inbox)).

![The client fleet: which shell and engine versions are talking to this deployment](shots/client-fleet.svg)

<!--i:eti-download-->
## Downloads and what members see

What the deploy shows members about its own measurement is a policy choice, and the console
states its posture in the interface: an internal deploy shows utilisation in full.

Since Lolly 1.2.0, when a Lolly Work workspace is connected, the app's first-run privacy line
says what the workspace keeps: what a person saves to its projects or shares through it, and a
log of their sign-ins and what they do there. A workspace that receives usage counts is said to, and
a person who had closed the line sees it once more. The connect step carries the same facts with a
warning to connect only to a server the person trusts. Without a workspace, nothing changes.

Downloads are measured per item: a client sends
`catalog.asset-download` when a catalog asset leaves as a file, with a coarse `via` label
(`direct`, `link` or `zip`) and no file name. The Overview shows "Most-downloaded catalog items"
beside "Most-used" (assets opened or placed).
Downloads follow the same attribution rule as every other event. Transforms and crops count as
tool activity, not a separate event, and the console says that on the page.

<!--i:eti-monitor-->
## Prometheus

`GET /metrics` exposes gauges for the audit-chain integrity flag, process uptime and memory (RSS), live
rate-limit buckets, per-provider enabled state, asset count and last error, and blob bytes
stored by driver. Its counters cover HTTP requests, blob bytes read by driver and response bytes
by delivery class. Two gauges appear only when they apply: `lw_siem_lag` (audit events the SIEM
receiver has not yet confirmed) while `siem.url` is set, and `lw_provider_credential_expiry_days` for a provider whose credential has a stated
expiry. Every series is an aggregate: none identifies a person, a blob or a request.

With `LW_METRICS_TOKEN` set, the endpoint needs that bearer token. Without one, only loopback
may read the metrics, and only on an evaluation instance with no proxy: in production, behind
`proxyAuth` or with `rateLimit.trustedProxyHops` above `0`, the endpoint answers `404`. The
route is registered before sign-in checks, so no other route can shadow `/metrics`. Which gauges
to alert on is in [operations](operations.md#monitoring), and
[metrics and alerts](metrics.md) lists every series.

The same series can also be pushed over OTLP to a platform team's OpenTelemetry
Collector, beside traces and logs. That export is off unless an endpoint is set, and it
includes no usage events and nothing about identity; see
[OpenTelemetry export](operations.md#opentelemetry-export).

<!--i:eti-link-->
## Related

- The authoritative record of governed actions: [audit log](audit.md)
- Every telemetry and retention key: [configuration](configuration.md#telemetry-activity-and-retention)
