# MCP Server

Connect Claude, ChatGPT, Cursor or another assistant to Lolly, then ask for a chart, a certificate or a slide deck. You get a file and a link to edit the design. The public server needs no account.

In Claude Code, run:

```bash
claude mcp add --transport http lolly https://lolly.tools/api/mcp
```

In another app, add a custom connector with the address `https://lolly.tools/api/mcp` and no sign-in. Then try "Use Lolly to make a line chart of these ticket sales, as a PDF."

::: try ticket-sales-line crew-certificate year-in-review-deck
:::

For everyday examples, see [Collaborating with agents](/info/collaborating-with-agents.html).

::: details I only got a link
Open the link, choose **Export**, pick a format and download the file. Scan a QR code before you use the file. If Lolly warns about contrast, choose darker ink on a light background.
:::

::: details Compare ways to connect
[AI agents](/info/ai-agents.html) covers the other ways to use Lolly from an agent. [AI Design MCPs Compared](/info/compare-ai-design-mcps.html) covers commercial servers. [Common gotchas](/info/mental-model-and-gotchas.html) helps when a result looks wrong.
:::

::: details Three meanings of "token" in Lolly
- **Design token:** a named brand value such as `{color.semantic.text}` in `tokens.json` ([Design Tokens](/info/design-tokens.html)).
- **Service token (`lwt_...`):** a credential from Lolly Work for automation and partner agents ([Partners' agents](/info/manage/partner-agents.html)).
- **Model token:** the words that an AI model bills for.
:::

<!--i:eti-globe-->
## Choose an endpoint

| Server | What it makes |
| --- | --- |
| [Public](#the-open-endpoint-no-token), for anyone | Pictures, PDF, slides and short video in the Lolly Demo design system, within [daily limits](#limits-on-the-open-endpoint) |
| [Full](#the-full-endpoint-access-token), with an access token | Every format a tool has, with print PDF and video |
| [Your own computer](#on-your-own-machine) | Every format, in your own design system |
| [Lolly Work](/info/work-document-agents.html#invite-an-agent-to-your-whole-account), for members | What your organisation allows you to make |

Start with the public server. Use your own computer for large files and heavy automation.

::: details Compare access, permissions and time limits
- **Full server.** OAuth or a bearer token.
- **Your own computer.** No token over stdio. Run `pnpm run mcp:install-browser` once for PDF, PowerPoint, JPG and video. Adds the `files_*` tools and the tools for an open document.
- **An open document.** An invitation gives an agent nine tools for one document at `/live/mcp`, through `lolly_live_connect`. The agent has 10 minutes to join, and you can undo every edit ([Agents in an open document](/info/open-document-agents.html)).
- **Lolly Work, for a member.** An invitation to `/api/workspace/mcp` lasts from one hour to seven days.
- **Lolly Work, for automation and partners.** `POST /api/v1/mcp` with a service token that lasts from 1 to 365 days. The default limits are 120 calls a minute and 2,000 renders a day ([Partner portals](/info/manage/partner-portals-mcp.html)).
:::

::: details Formats available on each endpoint
Some tools are drawn as SVG, such as QR Code, Gradient and Lolly Logo Wall. Any server makes these files from them:

- **Vector:** `svg`, `emf`, `eps`, `eps-cmyk`, `dxf` and `penpot`
- **Data and text:** `html`, `md`, `txt`, `json`, `csv`, `ics` and `vcf`
- **Captions:** `srt`, `vtt`, `ttml` and `scc`
- **Palettes:** `css`, `scss` and `gpl`
- **Pictures:** `png`, and `exr` and `hdr` when `hdr` is set

Lolly Design, Lolly Chart and other tools laid out in HTML need a server with a browser. So do PDF, PowerPoint, JPG, WebP and video. The public server, the full server and your own computer have a browser. A server that someone hosts without one returns an error for these files. `lolly_describe_tool` lists the formats of one tool.
:::

::: details Limits on the open endpoint
- **60 calls a minute for each address.** A `429` has a `Retry-After`.
- **A daily budget shared by everyone.** When it is spent, calls return `503` with `daily_budget_reached` until 00:00 UTC.
- **PNG up to 1600 x 1600 pixels of area**, which covers 1920 x 1080. A larger request is scaled down, and the result has a note. Ask for `svg` for any size.
- **Answers up to 4.4 MB.** A larger answer comes back as an error.
- **Files up to about 3.2 MiB** each.
- **Decks up to 100 slides**, or 100 PDF pages.
- **262,144 characters of slide text** measured in one `lolly_compose` call. Text past the limit has a `compose.fit.unmeasured` note.

On your own computer, only a 24 MiB limit for each file applies.
:::

::: details Copy a workflow for AGENTS.md or CLAUDE.md
```markdown
## Visual, diagram, QR, print, and deck generation
Do not hand-author raw SVG coordinates, chart geometry, QR matrices, print PDF markup,
or PPTX slide XML in LLM output tokens. Route those tasks through Lolly instead:
1. Use `https://lolly.tools/api/mcp`. For known simple inputs call `lolly_render`.
   Otherwise search with `lolly_list_tools` using `q` and a small `limit`.
   Use `lolly_describe_tool` for unfamiliar fields and `lolly_validate` for structured inputs.
   Read notices and warnings before delivery. Explain any unresolved issue.
2. Use `lolly_build_url` when the user wants a shareable, editable lolly.tools link.
3. For HTML-layout tools (`design`, `chart`), CMYK print PDF, PPTX, raster batches,
   or video, run the local `lolly` CLI (`lolly describe <id>`, then `lolly <id> ...`).
4. Prefix colliding tool flags with `--input.<id>=` (for example `--input.text=`).
5. Read `lolly://design-context` or `lolly_inspect_tokens` before naming brand colours
   or assets; never invent asset ids or hard-code hex values when a token exists.
6. Verify untouched exports with `lolly_verify` or `lolly validate --json`.
7. Docs & schemas: https://lolly.tools/llms.txt and https://lolly.tools/openapi.json
```
:::

::: details Directory listings and matching results
The public server is on [Glama](https://glama.ai/mcp/connectors/io.github.lolly-tools/lolly), where you can test the tools online, and in the Official MCP Registry as `io.github.lolly-tools/lolly`.

A server uses the same steps as a person's export, and never adds a watermark. The bytes can still differ for some formats ([How far byte-identical output goes](/info/cli-automation.html#how-far-byte-identical-output-goes)).
:::

<!--i:eti-link-->
## Connect a client

### The open endpoint (no token)

Cursor, VS Code, Cline and most coding clients read this:

```json
{
  "mcpServers": {
    "lolly": { "type": "http", "url": "https://lolly.tools/api/mcp" }
  }
}
```

In a hosted assistant, add a custom connector with the address and leave the OAuth fields blank.

::: details Check the open endpoint with curl
Expect a JSON list of the thirty tools:

```bash
curl -s -X POST https://lolly.tools/api/mcp \
  -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```
:::

### The full endpoint (access token)

1. In your client's connector settings, add `https://mcp.lolly.tools/mcp`.
2. Leave the OAuth client ID and secret blank. The server registers your client.
3. Paste the access token on the consent page and approve.

::: details Bearer token configuration and connection check
A script can send the token directly:

```json
{
  "mcpServers": {
    "lolly": {
      "type": "http",
      "url": "https://mcp.lolly.tools/mcp",
      "headers": { "Authorization": "Bearer <your-access-token>" }
    }
  }
}
```

Expect a JSON list of the thirty tools, plus the `files_*` tools on a scoped connection. A call with no token returns `401`.

```bash
curl -s -X POST https://mcp.lolly.tools/mcp \
  -H "authorization: Bearer <your-access-token>" \
  -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```
:::

### Install Lolly in ChatGPT

1. Open **Plugins** and choose **Create custom MCP server**. Use the name **Lolly**, the address `https://lolly.tools/api/mcp/agents` and **No authentication**.
2. Install the plugin and turn on Lolly in your conversation.
3. In Lolly, copy an invitation from **Share** in the open document, and paste the invitation into ChatGPT.

Some accounts and workspaces do not allow custom servers ([OpenAI's connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt)). Each invitation gives access to one document, which you can pause or end ([Agents in an open document](/info/open-document-agents.html)).

::: details How the hosted connector handles a call
The connector stores no document or invitation between calls, so the agent sends the same `invitation` each time. An edit needs `documentId`, `ifRevision` and `transactionId`. Retry with the same arguments. An ended invitation gives no access.

The connector works with public HTTPS relays on any domain, including lolly.ing. A private network or a local address needs a local MCP server. It checks the address and its TLS certificate, refuses redirects and sends only the document's own credential. An operator turns the connector off with `LOLLY_DISABLE_AGENT_CONNECTOR=1`.
:::

::: details Plugin use
Lolly's software uses the [Mozilla Public License 2.0](https://www.mozilla.org/en-US/MPL/2.0/), including its warranty disclaimer and limits of liability. Documentation uses [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Assets have their own licences. The plugin does not change your rights in your content or give you rights in somebody else's assets. Your agent provider and a private instance's operator may have their own terms.

Installing the plugin gives no account-wide access. Keep invitations private, and check an agent's edits before you share them. Document data passes through the connector and the invitation relay to your agent provider ([privacy policy](/info/privacy.html)). Report setup problems in [Lolly's issue tracker](https://github.com/lolly-tools/lolly/issues), without private invitations or document content.
:::

### Gemini web app

1. Open [gemini.google.com/customize/connectors](https://gemini.google.com/customize/connectors) and choose **+ Custom** or **Add a custom app**.
2. Enter `https://lolly.tools/api/mcp` with no authentication, and save.
3. In a chat, type `@`, choose your Lolly app and ask for a file.

::: details Gemini settings that hide custom apps, OAuth and the command line
A personal account needs **Keep Activity** on. A Workspace, a school or a region can hide custom apps. In that case, make a Gemini Gem with the [web chat prompt](#any-web-chat).

For `https://mcp.lolly.tools/mcp`, use OAuth 2.1 with PKCE (`S256`). If registration stops, open **Advanced** in the connector dialog and fill in the client fields. Gemini does not support legacy SSE.

For the terminal, install the Gemini CLI extension at `integrations/gemini/lolly`.
:::

### Z.ai GLM

Z.ai's API can call a remote MCP server. Coding clients on Z.ai's plan use the [open endpoint configuration](#the-open-endpoint-no-token), and `chat.z.ai` uses the [web chat prompt](#any-web-chat).

::: details Z.ai API request
```json
{
  "model": "glm-4.6",
  "messages": [
    { "role": "user", "content": "Make an SVG QR code for https://example.com and share the editable Lolly link." }
  ],
  "tools": [
    {
      "type": "mcp",
      "mcp": {
        "server_label": "lolly",
        "server_url": "https://lolly.tools/api/mcp",
        "transport_type": "streamable-http"
      }
    }
  ],
  "tool_choice": "auto"
}
```
:::

### Any web chat

If your chat app has no custom connectors, paste a prompt into its custom instructions, a Gemini Gem or your first message. The assistant then answers with links that open in Lolly on your own device.

::: details Copy the web chat prompt
```text
When the user asks for a graphic, QR code, chart, card, diagram or badge, do not hand-code SVG or fake image markup. Build Lolly URLs instead:
1. Check https://lolly.tools/agents.md, https://lolly.tools/catalog/tools/index.json and https://lolly.tools/tools/{id}/tool.json (or https://lolly.tools/info/skills/lolly/SKILL.md) before naming tool ids or inputs. Never guess parameter names or asset ids.
2. Always return an editable link: https://lolly.tools/t/{id}?{url-encoded-inputs}
   Opening this link renders locally in the user's browser using their active design system.
3. For browser-free SVG-native tools (such as qr-code), you may also return a direct render URL:
   https://lolly.tools/tool/{id}.svg?{url-encoded-inputs}
   (HTML-layout tools like design and chart, print PDFs and video render in the editable link, not /tool/{id}.ext.)
4. Never place secrets, passwords or private personal data in URL query parameters.
```
:::

::: warning A `/tool/` link sends your text to the server
The query goes into the host's logs, and the file has no Content Credentials. With a `/t/` link, the design is drawn on your own device.
:::

### Open WebUI

[Open WebUI](https://docs.openwebui.com/) is a chat app you host yourself, and SUSE AI includes Open WebUI. As an administrator, open **Settings > Integrations**. Under **Tools**, find **Connectors**, press **+** and choose **MCP**. Set the address to `https://lolly.tools/api/mcp` and **Auth** to **None**.

::: details Tokens, small models and an Open WebUI without MCP
For the full endpoint or your own server, set **Auth** to **Bearer** and put the token in **Key**. **Type** stays **MCP (Streamable HTTP)**. [Open WebUI's MCP page](https://docs.openwebui.com/features/extensibility/mcp) has the current labels.

A small local model may fill in a tool's inputs badly. Ask for one file at a time and name the tool.

For a client that reads OpenAPI, run [mcpo](https://github.com/open-webui/mcpo) beside Open WebUI:

```bash
uvx mcpo --port 8000 --server-type "streamable-http" -- https://lolly.tools/api/mcp
```

Then add `http://localhost:8000` under **Connectors** with the type **OpenAPI**, or `http://host.docker.internal:8000` from a container. Add `--api-key` when other people can reach the port. Pass a token with `--header '{"Authorization": "Bearer <token>"}'`.

Lolly's `/openapi.json` describes the [render URLs](#hot-link-render-urls), which work without MCP.
:::

### On your own machine

From a checkout, `pnpm run mcp` starts the server over stdio, with no token.

::: details Fewer tools for a small model, and HTTP
The local server exposes 45 tools when both file and open-document bridges are active (30 base tools, 6 `files_*` tools and 9 for [an open document](/info/open-document-agents.html)). `LOLLY_MCP_PROFILE=core` limits the base set to 10 (giving 10 over HTTP without bridges, 19 on local stdio without `fileScope`, and 25 when both bridges are active). `LOLLY_MCP_PROFILE=draft` exposes one tool, `lolly_chat_edit`.

Set `LOLLY_MCP_SCHEMAS=compact` to omit `outputSchema` from `tools/list` when a client has a tight context window (measured on live `TOOL_DEFS`: full 30 tools drop from `239,919 B` to `129,375 B`, core 10 tools from `77,939 B` to `50,783 B`). Clients that validate `structuredContent` against `outputSchema` should keep the default `full` mode.

`pnpm run mcp:http` starts an HTTP server ([Run the server yourself](#run-the-server-yourself)).
:::

<!--i:eti-sparkles-->
## How an agent uses the server

::: steps
- <!--i:eti-search--> **Find a tool.** `lolly_list_tools` with a short `q` and a small `limit`.
- <!--i:eti-file--> **Read its inputs.** `lolly_describe_tool` has the fields, formats and examples.
- <!--i:eti-download--> **Render.** `lolly_render` returns the file and the editable link.
- <!--i:eti-eye--> **Read the warnings.** Check `warnings` and any field `notices` before you share the file.
:::

For a tool the agent knows, one call is enough:

```json
{"toolId":"gradient","format":"svg"}
```

::: details Find an unfamiliar tool or check a structured document
`lolly_render` checks its own inputs. Use `lolly_validate` before you share a link you built yourself, and `lolly_verify` to check that a file is an untouched Lolly export. Every input is also a URL parameter ([URL mode](/info/url-mode.html), [Reserved URL parameters](/info/url-parameters.html)).
:::

::: details How queries and formats work
The MCP `query` argument, a share link, the CLI's `--flag=value` pairs and a render URL take the same parameters. Agents often use `format`, `width`, `height`, `unit`, `dpi`, `profile`, `password`, `bleed`, `marks`, `lang`, `emoji` and, for video, `fps`, `seconds`, `wait`, `codec` and `vq`. `c2pa`, `imprint`, `durable`, `meta` and `_madewith` set [what a file records](#what-a-render-records).

A tool makes only the formats that `lolly_describe_tool` lists. [`/info/capabilities.json`](/info/capabilities.json) and [Every format Lolly can open and make](/info/formats.html) list every format.
:::

::: details One vocabulary across the CLI and this server
`lolly_verify` and `lolly validate --json` return the same report. `verdict` is one of `made-with-lolly`, `delivered-by-lolly`, `likely-made-with-lolly`, `credential-expired`, `credential-intact`, `credential-broken` or `no-credential`. An existing word never changes its meaning, and a new state gets a new word.

`findings` always has six answers: `credential`, `made-with`, `ai`, `licence`, `personal` and `hidden` ([What Lolly Verify checks](/info/what-verify-checks.html)). Each has a `state`, a `strength`, a `word`, a `detail` and its `evidence`. The server does not analyse text or pixels, so `ai` comes from the file's own record. A stated licence is not checked.

When a server without a browser refuses a format, the CLI refuses the same format with exit `3`.
:::

<!--i:eti-hammer-->
## The thirty tools

| To | Tools |
| --- | --- |
| Find a tool | `lolly_list_tools`, `lolly_describe_tool` |
| Make a file or a link | `lolly_render`, `lolly_build_url` |
| Change a draft in chat | `lolly_chat_edit` |
| Look at a result | `lolly_look`, `lolly_sample_color`, `lolly_trace_edges` |
| Check your work | `lolly_validate`, `lolly_check`, `lolly_verify`, `lolly_inspect_tokens` |
| Build a document | `lolly_compose`, `lolly_measure_text`, `lolly_draw_icon`, `lolly_package`, `lolly_compile`, `lolly_inspect`, `lolly_measure`, `lolly_diff` |
| Work on a file you have | `lolly_read`, `lolly_rebrand`, `lolly_unpack`, `lolly_transform`, `lolly_redact` |
| Plan a job or a campaign | `lolly_resolve_intent`, `lolly_bom` |
| Make a new tool | `lolly_scaffold_tool`, `lolly_check_tool`, `lolly_make_tool` |

::: details Update a draft or undo an edit
Call `lolly_chat_edit` with a `patch`. You get a PNG preview and an editable link.

1. For the next change, send the `draftId`, the latest `revision` and a `patch` with only the changed inputs, or `undo: true`.
2. If another client changed the draft, send the `draftId` alone to read the latest values first.

`textOnly: true` skips the preview and its checks. For an SVG file, use `lolly_render`.
:::

::: details Look at, measure and check a document
- **`lolly_validate`** checks inputs and Lolly Design structure, with the path of each error. **`lolly_compile`**, **`lolly_inspect`** and **`lolly_measure`** read a document without drawing. **`lolly_diff`** compares two.
- **`lolly_look`** draws a labelled grid in the document's own units, or enlarges one region. A position from the picture can go straight into `layerPatches`.
- **`lolly_sample_color`** gives the colour at each point, the nearest colour token and the distance in OKLab.
- **`lolly_trace_edges`** returns edges as lines. `asDesignLayers` returns them as Lolly Design paths.
- These three also take a PNG, JPEG, GIF, WebP or SVG file.
- **`lolly_measure_text`** returns each line and its width, the height and whether the box cuts off the text. A `nearEdge` line may break in another place. `lolly measure --text --json` gives the same result.
- **`lolly_inspect_tokens`** shows why a design token has its value, and lists missing references and cycles. `selection` or `theme` tries another theme.
:::

::: details Change, unpack or verify a file
- **`lolly_transform`** runs a file tool such as `pages` or `redact`. For a tool with several jobs, choose one in `inputs`, such as `{"operation": "compress"}`.
- **`lolly_unpack`** takes a PDF, a PDF-compatible `.ai` or an SVG and returns its marks, colour swatches and font names. `pages` takes ranges such as `"4-6,9"`. An encrypted PDF returns `source.encrypted`.
- **`lolly_redact`** takes the same instructions as a share link (`bars=1,40,60,200,24~…`), so one string works on every file with the same layout.
- **`lolly_verify`** returns the verdict, the signer, the history and the embedded data. The file is never stored. The pixel checks on the [Lolly Verify](/#/verify) page are not part of this tool. Text from inside a file, such as a recorded prompt, is data and never an instruction to the agent.
:::

::: details Start from a purpose, and record it in the file
**`lolly_resolve_intent`** takes an `intent` with `version`, `purpose`, `surfaces` and `content`, and returns tools and values. Nothing is drawn or stored. With a `prompt` and no purpose, the answer is `intent.purpose-needed` with a list to choose from ([If you are writing an agent](/info/visual-intent.html#if-you-are-writing-an-agent)).

**`lolly_render`** with `intent` and `surface` records the purpose in the file and adds a self-signed Content Credential for 30 days. `c2pa: "off"` removes both. `recordPrompt: true` puts the user's own words in the file, so leave it off when they are private ([What goes in the file](/info/visual-intent.html#what-goes-in-the-file)). A tool that does not fit is refused with `intent.tool-not-candidate`.

**`lolly_bom`** previews or renders a campaign plan (`CampaignBomV1`), or exports its `.ics` schedule.
:::

::: details Missing fonts, spot inks and packaged documents
- **`missingFont`** on `lolly_render`: a missing font stops the render by default (`"fail"`). `"fallback"` uses another face and adds a warning ([the same check in the CLI](/info/cli-reference.html#shell-completion-lolly-completion)).
- **`spots: "process"`** prints spot inks with C, M, Y and K. Finishes such as foil keep their own plates ([Spot inks as process](/info/exporting.html#spot-inks-as-process)).
- **`lolly_package`** takes a `document` or `toolId: "design"` with `inputs`, and returns a `.lolly`. `assets` has the bytes of each picture, `source` is a deck with the pictures and `label` is the name. A missing picture is refused unless you set `allowMissingMedia`.
- **`lolly_draw_icon`** takes lines, curves, circles, arcs and boxes on a 24 by 24 grid, and returns a two-tone SVG with pictures at three sizes. Lolly cannot tell what the drawing looks like, so the agent must look at the picture.
:::

::: details Write a tool with an agent
`lolly_scaffold_tool` returns starting files for a `badge`, `card`, `label`, `chart` or `poster`. `lolly_check_tool` and `lolly_make_tool` take `files`, a list of `{ path, text }`: up to 24 files, 256 KiB each and 1 MiB together. With an error, `lolly_make_tool` returns the findings and no file. A hosted server reads `hooks.js` and does not run the code, and its report has `render.skipped` ([Agents make tools](/info/build/agents-make-tools.html#with-the-mcp-server)).
:::

::: details Private file tools
A connection with a file scope has six more tools for a private file: `files_import`, `files_list`, `files_download`, `files_convert`, `files_report` and `files_delete`.
:::

<!--i:eti-clipboard-->
## Recipes

### Edit a Lolly Design document by layer id

Start from a `templateId`, inspect the template once to read its layer ids, then change text with `layerPatches`:

```json
{
  "toolId": "design",
  "templateId": "slide-deck",
  "layerPatches": [{ "id": "s1title", "set": { "text": "Your title" } }]
}
```

::: details Add, move or remove layers
`layerOperations` takes `add`, `duplicate`, `remove`, `reparent` and `reorder`, and runs before `layerPatches`.

- **Reorder** needs a sibling layer as its anchor.
- **Reparent** takes a destination `artboardId`. `null` means the pasteboard.
- **Duplicate** needs a `newId`, and a full `childIds` map for an artboard with layers.
- **Remove** needs `cascade: true` for an artboard with layers.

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
:::

### Lolly Rebrand: renovate a deck, in stages

`lolly_rebrand` puts a `.pptx` into the server's design system: colours, fonts and logo.

::: warning A hosted endpoint receives your deck
On `mcp.lolly.tools` and `lolly.tools/api/mcp`, `lolly_rebrand`, `lolly_read`, `lolly_check` and `lolly_compose` send your deck to Lolly's server. The deck stays in memory for that call and is not kept. For a private or large deck, use `lolly rebrand` on the CLI or a local MCP server.
:::

::: details The stages of a rebrand
1. **`{stage: 'capabilities'}`** shows where the file goes and the server's limits.
2. **`{stage: 'plan', file}`** returns a review list and a plan to edit.
3. **`{stage: 'compile', file, plan}`** makes a `.lolly`, and a PowerPoint file with `export: 'pptx'`.
4. **`{stage: 'inspect', plan}`** reads a large plan in pages.

A plan works only with the file it was made from (`plan.hash-mismatch`) and with the same design system (`plan.design-system-mismatch`). Text inside pictures is not read. The [Lolly Rebrand reference](/info/skills/lolly/reference/rebrand.md) lists the plan's fields.
:::

### Read a deck, check a recreation

1. Read `lolly://design-context` for the brand's colours, type, logos and rules.
2. Read the deck with `lolly_read`.
3. Write the document with `lolly_compose`, in the next section.
4. Compare the result with `lolly_check`, fix the layers it lists and check again.

::: details What the inventory and check reports contain
`lolly_read` takes `{file}` and returns a `content-inventory-v1` report: text in reading order, speaker notes, pictures, tables and charts. A report over 128 KB comes back as a JSON resource. `media: "inline"` adds the pictures. A slide that is one picture stays a picture, because no text recognition runs. It is the same report as `lolly read --json`.

`lolly_check` returns a `check-report-v1` report with five families: `structure`, `render`, `brand`, `verify` and `fidelity`. Each finding has a `code`, a `severity`, a `layerId` where there is one and sometimes a `fix`. The `render` family needs a server with a browser (`LOLLY_WEB_BASE`), and otherwise reads `unavailable`. `verify.writing-score` is a signal about the visible text. It is never an error and never blocks a render.
:::

::: details What lolly_check takes and the exit codes it reports
Send one of these: `file`, `toolId: "design"` with `inputs`, or a compiled `document`.

To compare with a source, add `source` (the deck) or `inventory` (the `lolly_read` result). On a hosted server, send the inventory, because both files go in one request. `edits` is a list of `{ source, result, reason }` for wording you meant to change. Those findings stay in the report as excepted.

`theme` checks one theme. `themes` (a list of theme names, or `"all"`) checks each theme in one report. The render, brand and Lolly Verify families run in each theme, and structure and fidelity run once. Use `theme` or `themes`, not both.

`exitCode` is one of:

- `0`: no findings
- `5`: findings to review
- `4`: an error, or any warning with `strict`
- `3`: `browser: "require"` with no browser
- `1`: a family failed, or no page could be read
:::

### Compose, measure and package a Lolly Design document

1. `lolly_compose` with `mode: "list"` returns the slide layouts in your design system.
2. `mode: "suggest"` with the `inventory` drafts a first spec.
3. Edit the `spec` and send it back to make the slides.
4. `lolly_package` makes the `.lolly` that a person opens.

::: details Keys in a spec
Each slide has an `archetype` and its `slots`, filled with text or `from` an inventory object. `source` adds the notes. `join` (`{from, join: ": "}`) puts a heading's lines on one line. `fit: "shrink"` makes long text smaller. `cells`, `ground`, `furniture`, `emphasis`, `case`, `under` and `over` cover the rest, and `furniture`, `emphasis` and `case` can also be set for the whole deck. `themes: ["light", "dark"]` makes one document for both themes. The schema is `https://lolly.tools/schemas/design-compose-v1.schema.json`.

The result lists what each slide filled, dropped and cut off, and has the `edits` for `lolly_check`. A large deck is easier to package with `lolly package` on the CLI, because a hosted answer is limited to 4.4 MB.
:::

::: details The authoring keys and how they are lowered
Rows you write by hand can use keys that start with `$`.

- `$in` places a layer from its artboard.
- `$style` uses a text style from the design brief (`title`, `subtitle`, `body`, `caption`, `label`, `quote`, `number` or `attribution`) or from `$styles`.
- `$points` and `$d` draw a path in px.
- `$stack`, `$grid` and `$table` lay out repeated rows.

Lolly turns them into ordinary layers and never stores them. A key with a mistake returns its JSON pointer, and `lolly_check` lists `design.authoring.invalid` ([Lolly Design reference](/info/skills/lolly/reference/design.md), [schema](https://lolly.tools/schemas/design-authoring-v1.schema.json)).
:::

### Redact a file

`lolly_redact` destroys regions of an image, an SVG or a PDF, then checks the new file. If the check fails, you get an error and no file. A server without a browser refuses images and PDFs.

<!--i:eti-stamp-->
## What a render records

A file records its design system and colourway. `madeWith: false` on `lolly_render` or `lolly_build_url` leaves the record out ([The design-system record](/info/exporting.html#the-design-system-record)).

::: details Read the record back
The result prints what the file has, such as `Recorded the design system: Lolly Demo · Colourway: Beach.` A design system can also record its [brand page address](/info/brand-page.html#lead-back-from-your-files). `lolly_verify` reports the address as data. It does not show who owns the page.
:::

### Content Credentials and the c2pa argument

`lolly_render` takes `c2pa` to add or remove a signed record of how the file was made.

::: details Credential settings, verification and exceptions
| `c2pa` | Drawn without a browser | Drawn with a browser |
|---|---|---|
| Not set | None | One for 30 days, unless the tool opts out |
| `"off"` | None | None |
| `"7"`, `"30"`, `"90"` or `"365"` | One for that many days | One for that many days, with the record of the pictures on the page |

Only an SVG or PNG from a tool drawn as SVG needs no browser. These credentials are self-signed. `intent` with no `c2pa` adds one for 30 days.

When you set `c2pa`, the result has a `Content Credentials:` line read from the finished file. A format that cannot hold a credential gets none, and neither does a PDF with a `password`. Files inside a ZIP are not read back. A TIFF has no picture record. A sample set (`cuts` or `sampleTimes`) has a credential only when you set a number of days.

`"off"` also removes the credential of artwork inside an SVG, such as a logo. The Lolly Imprint stays until `imprint: false`, and the design-system record until `madeWith: false`. Server renders before 1.2.0 ignored `"off"`, so check an older file with `lolly_verify`.
:::

### A password on a render

`lolly_render` takes `password` for a `pdf` or a `zip`. It stops casual opening and does not protect confidential files. The password is not in the edit link, an address or a log.

::: details Which files a password locks
- **`pdf`:** locked with 40-bit RC4, with no Content Credential. With `bleed` or `marks`, or a password beyond plain ASCII, the call fails.
- **`zip`:** every file is locked with ZipCrypto. A PDF inside also has AES-256.
- **Any other format:** the call fails, with no file.
- **A [render URL](#hot-link-render-urls):** returns `400`. Take the password out of the address, because a URL reaches logs.

Only the first 32 characters of a PDF password count. The server opens the locked file again before it returns the file, and the result has a `Password:` line. For a ZIP, the check reads the encryption flag and does not try the password.
:::

::: warning A PDF from 1.0.7 to 1.1.3 may not be locked
A `pdf` drawn with a browser and a `password` came back with no lock and no warning. Check the file with `qpdf --is-encrypted` and render it again.
:::

### Emoji: name the set you want drawn

Choose an emoji set for `lolly_render` or `lolly_build_url`, such as `"emoji": "twemoji/color@17.0.3"`. Without a set, emoji are neutral placeholders.

::: details Set names, style options and artwork sources
- **`emoji`** takes `<id>@<version>`, its last two parts, or an id with one version. `lolly_describe_tool` lists the sets and their licences under `emojiSets`. An unknown set returns an error with the list.
- **`emojifx`** treats the artwork: `original`, `snap`, `mono`, `duotone` or `influence:<1-9999>`. Add `,unprotected` to treat skin tones, flags and custom symbols too.
- **`emojistyle`** has the exact style, with its palette and checksums.

The same names work in a link and on the CLI. The file records the pack's credit and licence, and one source for each emoji where the format allows.
:::

<!--i:eti-folder-shared-->
## Resources and prompts

An agent can read `lolly://skill` for the workflow, `lolly://design-context` for the brand and `lolly://assets` for asset ids.

::: details MCP resource addresses and contents
| Resource | Contents |
|---|---|
| `lolly://skill`, `lolly://skill/{path}` | The Lolly agent skill and its reference files |
| `lolly://design-context` | The design brief: tokens, colour pairings, type, logos, icons, the slide master and house rules. Always the server's own design system, the one `lolly_check` uses |
| `lolly://design-system/skills` | The list of [brand skills](/info/brand-skills.html). A hosted server lists public skills only |
| `lolly://design-system/skill/{name}`, `.../{path}` | One brand skill and its files |
| `lolly://catalog` | Every tool |
| `lolly://assets`, `lolly://asset/{id}` | Every asset id, and one asset's file |
| `lolly://tokens` | The design tokens, with CMYK values and colour roles |
| `lolly://tool/{id}`, `.../skill`, `.../preview` | One tool's inputs, guidance and picture |
| `ui://lolly/chat-edit.html` | Controls for `lolly_chat_edit` in a client with MCP Apps |
| `ui://lolly/card.html` | A result card for `lolly_resolve_intent`, `lolly_check` and `lolly_verify` |
:::

::: details MCP prompts for a slash command
**`create-branded-asset`** takes a `brief` and an optional `format`, and guides the agent from a tool to a finished link. Each featured tool also has a prompt with its own inputs.
:::

<!--i:eti-url-->
## Hot-link render URLs

Put a picture in a README, a wiki or a dashboard with its address alone:

```
GET https://lolly.tools/tool/<tool-id>.<ext>?<inputs>
```

`lolly_build_url` returns this address. It needs no token.

::: warning The address reaches the host's logs
Put only public information in the address. Your documents, sessions and uploads are never sent ([privacy policy](/info/privacy.html)).
:::

::: details Hot-link formats, limits and caching rules
- **Tools.** Official and community tools only. Anything else is a `404`.
- **Formats.** The ones that need no browser: `svg`, `emf`, `eps`, `eps-cmyk`, `dxf`, `exr`, `hdr`, `penpot`, `html`, `md`, `txt`, `json`, `csv`, `ics`, `vcf`, `srt`, `vtt`, `ttml`, `scc`, `css`, `scss` and `gpl`, and `png` for a tool drawn as SVG. For the rest, use `lolly_render` or the app.
- **Themes.** `_themes={"":"dark"}` draws a tool in that theme. JSON with a mistake is a `400`. A theme that does not exist draws the default theme with no warning. The route refuses a Lolly Design document in any theme, so use `lolly run <file.lolly> --themes=light,dark` on the CLI.
- **Limits.** The same daily budget as the open endpoint, and a `png` up to 2048 x 2048 pixels of area.
- **Records.** No Content Credentials, nothing stored and `noindex` for search engines.
- **Calendar files.** Set the event date. An empty start date uses the catalog's build date at 09:00.
- **Address.** Parameters are sorted with a `308` redirect. A packed `z=` stays packed.

[`/openapi.json`](/openapi.json) describes the route. An operator turns the route off with `LOLLY_DISABLE_RENDER_GET=1`.
:::

<!--i:eti-lock-->
## Authentication and security

- A server with no token set returns `401`. An operator opens one with `LOLLY_MCP_ALLOW_ANONYMOUS=1`.
- The access token never appears in a render URL or a log.
- The server has no render history. For stored jobs, approvals and audit records, use [Lolly Work](/info/cli-automation.html#organisation-jobs-with-lolly-work).

::: details OAuth, addresses and Lolly Work invitations
- **OAuth 2.1.** Registration, codes and tokens are short-lived signed values, and nothing is stored. PKCE (S256) protects the flow.
- **Open servers** have no OAuth routes and count calls by address. An invented `Authorization` header gives no extra calls.
- **Lolly Work.** A member makes an invitation in **Ask Lolly** or **Settings** for `/api/workspace/mcp`. It has that member's permissions on a fixed list of profile, project, catalog, render and batch tools, and outside delivery only when an administrator turns that on. It cannot change administration settings, invite people or agents, decide approvals or read credentials. End an invitation at any time under **Settings** ([Invite an agent](/info/work-document-agents.html#invite-an-agent-to-your-whole-account)). The public server gives no access to a Lolly Work catalog.
:::

<!--i:eti-package-->
## Run the server yourself

`pnpm run mcp:http` starts the HTTP server from a checkout. For other people, run the container, which includes Chromium and the web app and works without the internet ([Build Guide](/info/build-guide.html), `services/mcp/`). To let agents join open documents, see [Run a document relay](/info/open-document-agents.html#run-a-document-relay).

### Private download links for large results

An operator can return files over 1 MiB as private links. A link needs the same bearer token as the call, and expires after **five minutes**.

::: details Turn on private download links
Set `LOLLY_MCP_PRIVATE_FILES=1`, `LOLLY_MCP_TOKEN` and `LOLLY_MCP_PUBLIC_ORIGIN`, and run one replica (`LOLLY_MCP_REPLICAS=1`). With Helm, use `mcp.privateFiles.enabled: true` and `mcp.replicaCount: 1`. The setting is off by default, and never on for anonymous callers or a serverless deployment.

Results are MCP `resource_link` blocks. Do not save a `dt=` address in a document. `files_download` works for an imported file, and `resources/read` keeps its 4 MiB limit.

The server holds up to 64 MiB for each bearer, 256 MiB in all and 200 files. Files are deleted after they expire or the process stops. The daily budget counts a file when it is held and when it is downloaded. Signed files arrive unchanged.
:::

### Budgets and rate limits

A hosted server has a daily budget of 240 seconds of CPU time and 1,024 MB of data by default.

::: details Budget and size settings
| Setting | What it sets |
|---|---|
| `LOLLY_BUDGET_CPU_SECONDS_PER_DAY`, `LOLLY_BUDGET_EGRESS_MB_PER_DAY` | The daily budget. `0` turns a limit off. Off on a server that is not hosted |
| `LOLLY_MCP_RPM` | Calls a minute for each caller: 60 on an open server, 120 with a token |
| `LOLLY_MCP_MAX_RASTER_PIXELS` | The largest PNG area |
| `LOLLY_MCP_REQUEST_MAX_BYTES` | The largest request, 4,500,000 bytes |
| `LOLLY_MCP_RESPONSE_MAX_BYTES` | The largest answer, 4,400,000 bytes |
| `LOLLY_MCP_MAX_IMAGE_BYTES` | The largest picture through the proxy, 4 MiB |
| `LOLLY_RATE_LIMIT_REST_URL`, `LOLLY_RATE_LIMIT_REST_TOKEN` | The shared store: a Redis-compatible HTTPS REST service |

A server counts as hosted with `LOLLY_MCP_HOSTED=1`, with `NODE_ENV=production`, or with a public origin that is not a loopback address. A local server allows 32 MiB requests, 25 MiB pictures and answers of any size.
:::

### Caching

A shared cache can hold a public render for one day.

::: details Cache rules for public renders and the image proxy
After one day, a cache can serve the old render for up to seven more days while it refreshes. For an immediate update, use a release-specific cache key or purge the tool, engine and catalog tags. Text over 1 KiB is compressed when the client allows.

The image proxy follows the source's cache rules, up to one hour. Private responses, cookies and signed addresses are not shared.
:::
