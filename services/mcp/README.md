# lolly-mcp-server

Lives at `services/mcp/` in the [`lolly`](https://github.com/lolly-tools/lolly) repository.
Before 2026-09-11 this was its own repository, `lolly-mcp-server`, mounted as a git
submodule; its history came across intact and is archived at the old URL with a redirect
notice.

Builds **within the repository** - depends on sibling workspace packages
(`@lolly/engine`) / relative paths that only exist in that layout.

## Directory listings

[![Lolly MCP connector rated A on Glama](https://glama.ai/mcp/connectors/io.github.lolly-tools/lolly/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.lolly-tools/lolly)

Browse the 30 tools, check the quality score and test the endpoint online with [MCP Inspector](https://glama.ai/mcp/inspector) on the [Lolly Glama connector listing](https://glama.ai/mcp/connectors/io.github.lolly-tools/lolly).

The server is also published in the Official MCP Registry as `io.github.lolly-tools/lolly` (`streamable-http` remote `https://lolly.tools/api/mcp`, generated from `services/mcp/server.json`).

## Tool profiles

Choose the connection for the job. Check `tools/list` on the connection you use.

| Connection | Full | Core | Draft |
| --- | ---: | ---: | ---: |
| Public lolly.tools | 30 | | |
| Local stdio | 45 | 25 | 1 |

The local full and core profiles include six file operations and nine live document operations. An invitation still determines which documents an agent can access.

<details>
<summary>Base operations by workflow</summary>

The full profile starts with 30 operations in five groups.

- **Core (10 tools):** `lolly_list_tools`, `lolly_describe_tool`, `lolly_validate`, `lolly_build_url`, `lolly_render`, `lolly_transform`, `lolly_check`, `lolly_inspect_tokens`, `lolly_redact`, `lolly_verify`
- **Design & Document Authoring (7):** `lolly_compile`, `lolly_inspect`, `lolly_measure`, `lolly_diff`, `lolly_measure_text`, `lolly_compose`, `lolly_package`
- **Visual Inspection (3):** `lolly_look`, `lolly_sample_color`, `lolly_trace_edges`
- **Brand, Decks & Campaigns (6):** `lolly_read`, `lolly_rebrand`, `lolly_unpack`, `lolly_resolve_intent`, `lolly_bom`, `lolly_draw_icon`
- **Tool Authoring & Draft Chat (4):** `lolly_scaffold_tool`, `lolly_check_tool`, `lolly_make_tool`, `lolly_chat_edit`

</details>

Set `LOLLY_MCP_PROFILE=core` to limit the base operations to ten. Local stdio still adds the file and live operations.

Set `LOLLY_MCP_SCHEMAS=compact` to omit `outputSchema` from `tools/list` when context budget is tight (measured on live `TOOL_DEFS`: full 30 tools `239,919 B -> 129,375 B`, core 10 tools `77,939 B -> 50,783 B`). Keep the default `full` mode for clients that validate `structuredContent` against `outputSchema` and for directory listings.

For a local model with a small context window, set `LOLLY_MCP_PROFILE=draft`
on the stdio server. This exposes just `lolly_chat_edit` and its preview card.
It skips the catalog prompts, file tools and live bridge. The model still
needs to carry the last draft ID and revision between edits. See
[Editing QR links in chat](#editing-qr-links-in-chat) for a local test and
an example of client assistance.

```sh
LOLLY_MCP_PROFILE=draft node services/mcp/bin/lolly-mcp.ts
```

## Protocol and transports

The server implements the stateless core of
[MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28),
with tools, resources and prompts over stdio and Streamable HTTP. Every modern
request carries its version and client capabilities; discovery is optional:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": { "name": "example", "version": "1" }
    }
  }
}
```

HTTP clients POST to `/mcp` (standalone) or `/api/mcp` (hosted), with
`Content-Type: application/json`, `Accept: application/json, text/event-stream`,
the bearer token, `MCP-Protocol-Version: 2026-07-28`, and a `Mcp-Method` header
matching the method. `tools/call` and `prompts/get` also require `Mcp-Name` equal
to `params.name`; `resources/read` uses `params.uri`. Unicode, whitespace-padded
and sentinel-shaped names use the spec's UTF-8 Base64 header encoding. Header
mismatches return HTTP 400 and error `-32020`; unsupported versions return
`-32022` with the supported versions. All current tool schemas omit
`x-mcp-header`, so no custom parameter headers are required.

Successful modern results carry `resultType: "complete"` and server identity.
Discovery and list results have a 60-second private cache hint; resource reads
are immediately stale (`ttlMs: 0`). Caches must remain within the authenticated
scope. HTTP responses use `Cache-Control: no-store`. The server returns JSON;
subscriptions, tasks and client input requests are not advertised. There are no
protocol sessions or standalone GET streams. Private files use explicit handles
and the existing authenticated owner scope. HTTP responses default to
`private, no-store, max-age=0, no-transform` with `CDN-Cache-Control: no-store`;
public render/proxy responses explicitly select their delivery policy. The
origin negotiates gzip/Brotli for text over 1 KiB without changing decoded bytes.
Compressed responses weaken their ETag; they do not claim wire-byte equality
with the uncompressed representation.

### Editing QR links in chat

Call `lolly_chat_edit` with `{"patch":{"url":"https://example.org/tickets"}}`.
The response includes a PNG, the applied fields, an editor link and a draft ID.
To change just the ink, use the returned ID and revision, for example
`{"draftId":"…","revision":1,"patch":{"color":"#102030"}}`.
Set `textOnly` to omit the PNG. MCP Apps hosts can display the same tool through
`ui://lolly/chat-edit.html`. The card never saves a master, submits or exports.

A public draft starts from the active profile and optionally a built-in
`templateId` and `presetId`. Its link contains public settings. Set
`LOLLY_WEB_BASE` to the matching editor. The server keeps up to 256 public
drafts in process for 30 minutes. Route follow-ups to the same process.
The editor link still works after eviction or restart.

<details>
<summary>What happens if a model gets a name or value slightly wrong?</summary>

The same input matcher runs before draft edits, validation, link creation,
compilation and rendering. Exact IDs take priority. For example, a model can
send `{"toolId":"QR Code","patch":{"destination":"https://example.org","ink":"red"}}`.
Lolly uses the active palette and reports the swatch name and hex. Show the
returned colour and any contrast warning before approving the QR.

- A registered tool, template or visible preset can be named by a unique
  display name. If one tool's name matches another tool's ID, Lolly checks
  which tool accepts all the fields. For example, `Quote` with `discount`
  and `currency` selects Sales Quote. Without distinguishing fields, choose
  `quote` or `quote-card` explicitly. Keep retired preset IDs exact.
- An editable field accepts a unique label, an author's `editAliases`, common
  synonyms, abbreviations such as `qty`, initials such as `CTA` and a single
  typing slip in a longer name. Ties require an exact ID. These rules never
  guess a tool ID, asset identity or URL. Selects can use labels and declared
  aliases. Plain numeric
  strings and `true` or `false` become typed values only in matching controls.
- Colour inputs try palette names first, then match CSS names against the
  palette in OKLab. A distant match needs a choice. Explicit hex stays exact
  and must still satisfy any brand restriction.
- If two keys target one field, send one canonical ID. For an expired or
  changed draft, refresh before editing. Never infer an invitation or draft
  ID from the most recent call in another conversation.

</details>

<details>
<summary>Testing a small local model with a public QR draft</summary>

Use the same three requests for each model. Create a QR code, change its
destination, then change the ink. Show the PNG and editor link returned by
MCP directly. A model can invent a preview link even after a successful call.

Run the web shell locally with the same profile as the probe. Start a local
OpenAI-compatible server with tool calling enabled. From the repo root, replace
the model alias and ports with your own.

```sh
export LOLLY_PROFILE=lolly-demo LOLLY_WEB_BASE=http://127.0.0.1:5173
node services/mcp/scripts/local-qr-probe.ts qwen35-2b direct 8080
node services/mcp/scripts/local-qr-probe.ts qwen35-2b typed 8080
node services/mcp/scripts/local-qr-probe.ts qwen35-2b assisted 8080
```

- **Direct** offers the advertised draft editor alone.
- **Typed** narrows the patch to `url` and `color`. The model still returns the
  draft ID and revision.
- **Assisted** also keeps the handle and revision in the client for this one
  conversation. The model sees the applied fields and link. Discard the handle
  on expiry or a conversation change. Stop on a conflict and refresh with the
  user before retrying.

Each run expects one tool call per turn. It checks the same draft advances
through revisions 1 to 3, decodes each PNG and checks the fields and editor
link. A failed run exits nonzero. This optional probe uses synthetic public
inputs and never opens a Work invitation. It measures editing after tool
selection. Record the mode alongside the model and the result.

</details>

For private work, mount a dedicated authenticated `createMcpHttpHandler` with
a `workChat` resolver. Use the verified bearer principal to look up the same
`WorkChat` object on each request. Return undefined for unknown invitations.
The instance owns the draft, the same-origin editor path, the design system,
the PNG preview callback and the invitation's allowed and locked fields.
Use a separate draft for each invitation. Record expiry in Unix milliseconds,
expire the object on revocation, and increment its revision for outside changes.
The editor must enforce the invitation independently. The first call may
use `{}`. No call can choose a different draft or widen its field scope.

For a tool hosted only on the instance, the authenticated resolver can set
`WorkChat.manifest` to the verified tool definition and supply the prepared
draft values. Omit template and preset IDs on this path. The host handles
template selection, approval and preview. The server checks the schema,
engine version and tool ID, and never executes instance hooks. Replace the
manifest and advance the revision when the definition changes. A tool call
cannot supply a manifest.

Tool, template and preset declarations may each supply `chatInputs` in display
order (two to four declared IDs). The last list wins. All `lockedInputs` lists
apply together. Only visible scalar fields can appear in the card.

### Private result downloads

`LOLLY_MCP_PRIVATE_FILES=1`, a configured `LOLLY_MCP_TOKEN`, canonical
`LOLLY_MCP_PUBLIC_ORIGIN`, and a single gateway process enable authenticated
result links. Set `LOLLY_MCP_REPLICAS=1` explicitly on container deployments.
The Helm equivalent is `mcp.privateFiles.enabled=true,mcp.replicaCount=1`.
Do not distribute these process-local handles across replicas; the chart uses
Recreate updates, and a restart invalidates every held result. The runtime
disables private files when an explicit replica count is not one. Anonymous
access and Vercel never offer result links.

Tool outputs over 1 MiB become `resource_link` blocks at
`/api/mcp/files/<uuid>?dt=...`. `files_download` creates the same link for a
private handle. GET/HEAD require the currently valid creating bearer and a
configured-host, exact-path, principal-bound HMAC token that expires at 300
seconds (no clock-skew grace). Stored bytes are integrity checked before delivery;
the route never re-renders or signs a file. Files live in a 0700 temporary
directory with 0600 permissions, bounded owner/global/count quotas and expiry
cleanup. Hold and download bytes count against the daily budget. Never persist
these temporary URLs as asset identities or provenance ingredient URLs.

### Hosted size limits

A hosted server works to three size settings, each a whole number of bytes
(`src/hosted.ts`). A value that is not one keeps the default and is reported
once in the log.

| Setting | Default | What it limits |
|---|---|---|
| `LOLLY_MCP_REQUEST_MAX_BYTES` | 4,500,000 | The JSON-RPC request body the gateway reads, and so the room the file tools have for a file and its base64 |
| `LOLLY_MCP_RESPONSE_MAX_BYTES` | 4,400,000 | The JSON-RPC answer sent; a larger one becomes a tool error that says why |
| `LOLLY_MCP_MAX_IMAGE_BYTES` | 4 MiB | The image `/api/fetch-image` fetches |

A server is hosted when it sets `LOLLY_MCP_HOSTED=1` or `NODE_ENV=production`
(every image and both Helm charts set the second), or when
`LOLLY_MCP_PUBLIC_ORIGIN` is not a loopback address. A local server reads none
of these settings: it takes 32 MiB requests, sends answers of any size and
fetches images up to 25 MiB. The sovereign chart sets all three explicitly
(`components.mcp.limits`); keep the request limit within the edge's 32 MiB MCP
request body. The Vercel function adapter states its platform's limits as these
same settings in `src/vercel-platform.ts`.

lolly_check's render family opens a browser on a hosted server only where the
browser tier exists: a Chromium on disk (or `LOLLY_BROWSER_PATH`,
`LOLLY_BROWSER_CHANNEL`) and a web shell to drive (`LOLLY_WEB_BASE`, or a built
shell at `LOLLY_WEB_DIST`). Elsewhere it reports the family as unavailable.

### Separate gateway admission counters

`LOLLY_MCP_ADMISSION_NAMESPACE` optionally separates a gateway's rate limits and
daily CPU/egress budget on the same Redis-compatible REST store. The default is
`mcp`, preserving the existing counter keys. For a separate authenticated gateway,
use a stable distinct value such as `mcp-restricted-v1`; keep the anonymous
gateway's setting unchanged. Values must start with a lowercase ASCII letter and
contain 1-64 lowercase letters, digits, underscores or hyphens. Invalid values
refuse startup, including standalone HTTP and its final accounting flush.

This setting changes counters only. It does not grant authorization, create
caller identities, isolate backend capacity or make process-local result handles
portable. Every replica of one gateway must use the same namespace. Changing the
namespace starts a different counter set and must be an explicit operator choice,
not a way to reset an exhausted daily budget. Keep the namespace fixed across
restarts and ordinary releases; final drain accounting uses the same setting.

Existing clients can still initialize with `2025-11-25`, `2025-06-18` or
`2025-03-26`. An unsupported initialize version selects `2025-11-25`; arbitrary
versions are never echoed. Legacy requests retain their original result shape
and optional HTTP metadata headers. Modern requests use `server/discover` and
per-request metadata without an initialize handshake. Keep these paths separate
when adding protocol features.

Local HTTP binds to `127.0.0.1` by default. Set `LOLLY_MCP_BIND_HOST` explicitly
for a container listener. Configure `LOLLY_MCP_PUBLIC_ORIGIN` for hosted use;
browser requests must match that origin or an exact origin in the comma-separated
`LOLLY_MCP_ALLOWED_ORIGINS`. Requests without an Origin header are supported.
OAuth authorization responses include the canonical issuer (`iss`). Codes and
tokens are scoped to the configured `/api/mcp` resource. Clients with older
unscoped credentials must reconnect. Authorization pages prohibit framing.
Registration
accepts `application_type: "web"` or `"native"` and retains omitted values for
older clients. Dynamic registration remains for compatibility; Client ID Metadata
Documents are not advertised.

`test/protocol-2026.test.ts` exercises both protocol eras, real HTTP requests and
stdio shutdown. `scripts/check-mcp-live.ts` checks modern discovery/list results
and legacy initialization when an authenticated deployment is available.

## Authoring and rendering

For agent-authored assets, use the discover → describe → validate → render
workflow. `lolly_describe_tool` returns each tool's JSON Schema and any built-in
templates/presets. `lolly_validate` reports exact invalid paths; compile, URL
building and render enforce the same validation rather than silently accepting a
misspelt field. Design calls may pass `templateId` / `presetId` and receive the
shared artboard/layer inspection report before any pixels are drawn. After an
inspect, `layerPatches` updates text/assets by stable layer ID without copying a
template's geometry into the request.

Use `layerOperations` when the layer set itself changes. Its strict `add`,
`duplicate`, `remove`, `reparent` and `reorder` operations run in order before
`layerPatches`, so a newly created or moved layer can be patched in the same
request. Reorder and reparent may name a sibling with `beforeId` or `afterId` and
update the rendered `order`/`z`; `artboardId: null` reparents to the pasteboard.
Every duplicate takes an explicit `newId`. Duplicating a non-empty artboard also
requires a complete `childIds` map, so the result never contains opaque generated
IDs. Removing a non-empty artboard requires `cascade: true`.

```json
{
  "toolId": "design",
  "templateId": "slide-deck",
  "layerOperations": [
    {
      "op": "add",
      "layer": { "id": "s1-kicker", "kind": "text", "frame": "slide1", "text": "Draft" },
      "afterId": "s1title"
    }
  ],
  "layerPatches": [
    { "id": "s1-kicker", "set": { "text": "Agent-added context" } }
  ]
}
```

Duplicate a complete artboard while keeping every resulting ID addressable:

```json
{
  "toolId": "design",
  "templateId": "slide-deck",
  "layerOperations": [
    {
      "op": "duplicate",
      "id": "slide1",
      "newId": "slide1-copy",
      "childIds": {
        "s1accent": "s1accent-copy",
        "s1title": "s1title-copy",
        "s1body": "s1body-copy"
      },
      "afterId": "slide1"
    }
  ]
}
```

## Hosted AI scope

Hosted MCP rendering has no member AI policy lease. Its headless host therefore
omits speech, upscaling, model-based background removal and OCR APIs. Its browser
render contexts disable the matching web shell's supported AI paths and reject
model asset requests. Work's Managed AI switch does not enable MCP AI. Ordinary
non-model rendering, file processing and the standalone CLI/TUI are unchanged.

Promote the matching updated shell and MCP code together. These application
controls do not sandbox arbitrary custom JavaScript or govern an independent CLI;
review trusted tools, endpoint controls and network access for the service scope.

`lolly_render` and `lolly_inspect` accept an explicit production still contract.
The render core checks final bytes and can try declared input alternatives using
`productionRepair`; failures retain their measurement report. See
[Production checks](../../docs/production-checks.md) for capabilities and examples.
