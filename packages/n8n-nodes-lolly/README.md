# n8n-nodes-lolly

Official Lolly community nodes for n8n workflows. Run Campaign Bill of Materials (`lolly/campaign-bom-v1`) expansion, 2D variant matrix pivots, exception-only review triage, RFC-5545 calendar feeds, Lolly Work durable renders, governed deliveries, and HMAC-signed webhook triggers.

## Nodes

### Lolly (`lolly`)

Action node with three resources:

1. **Campaign BOM (`bom`)**
   - `preview`: Expand a Campaign BOM offline or through MCP `lolly_bom` (`mode: "preview"`), deduplicating upstream ingredients and checking schedule and rights windows.
   - `run`: Execute MCP `lolly_bom` (`mode: "run"`), returning validated `ReleasePacketV1` JSON records and attaching rendered assets as n8n binary properties.
   - `matrixPreview`: Build a 2D pivot summary across `rowAxis` and `colAxis` (`locale`, `channel`, `surface`, `format`, `tool`, `colourway`).
   - `exceptionTriage`: Expand a BOM, evaluate schedule and rights windows plus optional MCP `lolly_check` findings, and flag or filter cells with `error` or `warn` findings for human review routing in Slack or a CMP.
   - `calendarIcs`: Generate an RFC-5545 `.ics` calendar feed from scheduled BOM cells with an optional `schedule.ics` binary attachment.

2. **Work Campaign & Render (`workCampaign`)**
   - `createCampaign`: `POST /api/v1/campaigns`
   - `getCampaign`: `GET /api/v1/campaigns/:id`
   - `approveCampaignSlice`: `POST /api/v1/campaigns/:id/approvals`
   - `getCampaignCalendarIcs`: `GET /api/v1/campaigns/:id/calendar.ics`
   - `createRender`: `POST /api/v1/renders` (with `Idempotency-Key` support)
   - `getRender`: `GET /api/v1/renders/:id` (with optional byte fetch from `/api/v1/renders/:id/output/default`)
   - `createBatch`: `POST /api/v1/render-batches`
   - `getBatch`: `GET /api/v1/render-batches/:id`

3. **Work Governed Delivery (`workDelivery`)**
   - `deliverRender`: `POST /api/v1/renders/:id/deliveries`
   - `deliverCampaign`: `POST /api/v1/campaigns/:id/deliveries`
   - `getDelivery`: `GET /api/v1/deliveries/:id`
   - `retryDelivery`: `POST /api/v1/deliveries/:id/retry`

### Lolly Trigger (`lollyTrigger`)

Signed `POST` webhook receiver for Lolly Work callbacks and notification events:

- Verifies `x-lolly-timestamp` and `x-lolly-signature` (`sha256=<hex>`) with `crypto.timingSafeEqual` and a configurable replay tolerance window (default 300 seconds).
- Deduplicates retried deliveries via an in-memory bounded ring buffer keyed by `x-lolly-delivery-id`.
- Classifies incoming payloads into `render`, `render-batch`, `automation-job`, or `campaign` events and filters by configured event types.
- Optionally downloads finished output bytes using `x-lw-render-token` or `x-lw-job-token` headers and verifies `SHA-256 === outputSha256` before attaching binary output.

## Credentials (`lollyApi`)

Configure one `Lolly API` credential with any combination of:

- **MCP Endpoint URL (`mcpUrl`)** and **MCP Bearer Token (`mcpToken`)** for remote `lolly_bom` and `lolly_check` tool calls.
- **Lolly Work Base URL (`workBaseUrl`)** and **Lolly Work API Token (`workApiToken`)** for `/api/v1/*` campaign, render, batch, and delivery endpoints.
- **Webhook Signing Secret (`webhookSecret`)** for `LollyTrigger` HMAC-SHA256 verification.

## Self-Contained Build

Build the zero-dependency n8n bundle into `packages/n8n-nodes-lolly/dist/`:

```bash
node scripts/pack-n8n-nodes.ts
```

The bundler inlines first-party `@lolly-tools/core` and `@lolly/engine` modules with `esbuild` and copies `icons/lolly.svg` next to each built node so the package installs in n8n with zero `@lolly/*` runtime dependencies.
