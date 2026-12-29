# AI Agents

An AI agent decides what a file says and fills in a tool's inputs. Lolly draws the result in your design system, using the tool’s layout, type and colours.

No image model is involved. A finished QR code, badge, chart or slide deck comes back as a file, with an editable link a person can open to adjust the design by hand.

If you are a creator, designer, marketer or team lead looking for everyday workflows on your phone, in your browser, with free local models in Ollama or LM Studio, in a chat window or across Lolly Work, start with **[Collaborating with agents](/info/collaborating-with-agents.html)** in Create. Keep reading here for the protocol surfaces, CLI flags, MCP tools and machine-readable entry points.

::: note When an agent should call Lolly
- **Repeatable brand accuracy:** typography, colour tokens, spacing and layout geometry come from the tool and design system, never from prompt guesswork.
- **Token savings:** ask the agent for the values that change and let Lolly render the layout. [Compare token counts and setup effort](/info/create/collaborating-with-agents.html#how-many-tokens-can-you-save) for one person, a team and a Lolly Work instance.
- **Delivery quality:** specify dimensions, colour profile or frame rate in the export settings. [Check the finished file and count retries](/info/create/collaborating-with-agents.html#how-many-tokens-does-a-finished-file-take).
- **Direct human-in-the-loop editing:** every render can return an editable link so a person can open and adjust the same state in the browser.
:::

There are four core ways to connect an agent to Lolly, plus optional team governance through Lolly Work, and you can mix them:

::: cols
## A link

A tool's settings fit in a URL. The agent writes the link and a person opens it to export or edit the finished design. Nothing needs installing. See [URL Mode](/info/url-mode.html).

## The CLI

The same settings as `--name=value` flags, with the file written to disk. It runs on your own machine, so nothing leaves the device. See [the CLI](/info/cli.html).

## The MCP server

The agent calls Lolly's tools itself and gets the file back with an editable link: from the open endpoint on lolly.tools, from a full endpoint with a token or from a server on your own machine. For Print PDF or video, use the full endpoint or a local server with its browser installed. The open endpoint does not render these formats. See [MCP Server](/info/mcp.html).

## An open document

The agent joins a document a person already has open and edits it alongside them, with each change shown in People and kept as an undo step. See [Agents in an open document](/info/open-document-agents.html).
:::

| Surface | Best for | Runtime and auth | Editability |
|---|---|---|---|
| [MCP server](/info/mcp.html) | Autonomous tool discovery, schema validation and rendering from coding or chat agents | Open endpoint on lolly.tools (no account), local server or token-authenticated full endpoint | Returns bytes plus a live editable URL for the same tool state |
| [CLI](/info/cli.html) | Local scripts, CI pipelines, batch generation and offline file transforms | Runs locally on your machine with no account or network required for core tools | Re-run with changed flags or open the matching URL in Lolly |
| [Shareable links](/info/url-mode.html) | Text-only agents, chatbots and lightweight handoffs with zero installation | Renders in the recipient's browser on their device; no account required | Opens directly in the tool with every field pre-filled and editable |
| [Open document](/info/open-document-agents.html) | Live co-editing beside a person in Lolly Design, Deck or Chart | Scoped document invitation; changes appear live in People | Every change is a normal undo step in the shared document |
| [Lolly Work](/info/organisation.html) | Organisation-wide templates, governed DAM assets, approvals, audit trails and personal [account invitations](/info/work-document-agents.html#invite-an-agent-to-your-whole-account) | Self-hosted server with organisation sign-in, policy rules and member-scoped `/api/workspace/mcp` invitations | Shared workspace documents, projects and rendered files within your own access |

Start with the MCP server if your agent speaks MCP, and with a link if it can only write text. **Connect an agent**, in [Lolly Design System Setup](/info/brand-studio.html#connect-an-agent), gives you text to paste for each choice: an `AGENTS.md` for a project, or the MCP settings for Claude Code, Cursor or VS Code, each with a plain line on what each connection can do. On a Lolly Work instance, open **Ask Lolly** (or **Settings**) and choose **Invite agent** to create a time-limited invitation for a document, a project or your whole account, and revoke any active invitation under **Settings**.

<!--i:eti-repeat-->
## Hybrid human and agent workflow

Agents and people work on the same underlying state rather than passing flat exports back and forth:

::: steps
- <!--i:eti-sliders--> **Structure intent and inputs** The agent picks a tool (or calls `lolly_resolve_intent`) and supplies clean text, numbers and catalog asset ids.
- <!--i:eti-palette--> **Render with your design system** Lolly applies your fonts, colours, rules and layout geometry locally without spending model tokens on layout math.
- <!--i:eti-pen-tool--> **Remix in the browser if needed** A person opens the returned link to adjust wording, crop an image or refine visual hierarchy directly.
- <!--i:eti-shield-check--> **Clean and sign before publishing** Strip personal metadata when needed, verify house rules and export with Content Credentials attached.
:::

<!--i:eti-shield-check-->
## Operational guarantees

- **Repeatable outputs:** the same tool, design system and inputs produce the same layout every run; see [byte-identical output](/info/cli-automation.html#how-far-byte-identical-output-goes) for per-format details.
- **Offline core tools:** CLI and local MCP runs render SVG-native formats, charts, QR codes and file cleanup without calling an external model or cloud service.
- **Explicit refusal codes:** unknown fields, invalid values, unsupported formats and permission-locked inputs fail cleanly with exact paths rather than guessing silently.
- **Token usage:** rendering uses no model tokens. Count the agent’s prompts, tool calls and responses when estimating the whole job.

<!--i:eti-file-plus-->
## Your first render

In Claude Code, connect the open endpoint. It needs no account:

```bash
claude mcp add --transport http lolly https://lolly.tools/api/mcp
```

Then ask: "Use Lolly to make a QR code for https://example.com as an SVG."

::: check The agent hands back a file and a link
Expect the SVG and a link to the same design. Scan the code to check the destination. If a contrast warning appears, try darker ink on a light background and scan again.
:::

[Connect a client](/info/mcp.html#connect-a-client) has the setup for other clients and for the full endpoint.

An agent that can only write text can send a link instead. This one opens the Chart tool with the numbers filled in:

```
https://lolly.tools/t/chart?chartType=donut&heading=Most+people+came+by+train&data=Arrived+by,Share%0ATrain,46%0ABus,21%0ABike,18%0ACar,15
```

![A donut chart titled Most people came by train, with four slices: train, bus, bike and car](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Ddonut%26heading%3DMost%2520people%2520came%2520by%2520train%26data%3DArrived%2520by%252CShare%250ATrain%252C46%250ABus%252C21%250ABike%252C18%250ACar%252C15%26full&width=1240&height=820&dpi=192&waitMs=2200&format=svg&cropSelector=%23tool-canvas&walker=1&css=%23tool-canvas%7Bbackground%3A%23fff%7D&filename=auth-url-render&try=1)

Add `&format=svg&export` to the link and the file downloads as soon as the page opens.

The same inputs work as CLI flags, which write the file instead of opening a page:

```bash
pnpm run cli chart --chartType=donut --heading="Most people came by train" \
  --data=$'Arrived by,Share\nTrain,46\nBus,21\nBike,18\nCar,15' \
  --export=svg --output=./arrivals.svg
```

::: note Some formats need a paint engine
The CLI writes vector, data and PNG files from SVG-native tools with no browser. JPG, WebP, PPTX, video and most PDF go through the Lolly desktop app or the CLI's own headless Chromium; [Render with the CLI](/info/cli-rendering.html#what-the-cli-can-render) shows which needs which.
:::

<!--i:eti-sliders-->
## Read a tool's inputs before you fill them

Do not guess parameter names. Each tool's manifest, served at `/tools/<id>/tool.json`, lists every input id, type and default. On the MCP server, `lolly_describe_tool` returns the same as a JSON Schema. On the CLI:

```bash
pnpm run cli qr-code   # prints inputs, defaults and supported formats
pnpm run cli           # lists every available tool
```

Feed that schema to the model so it only writes valid inputs. Anything that is not an input is a reserved parameter, such as `format`, `export`, `width` and `height`. [Reserved URL parameters](/info/url-parameters.html) lists them all. Any name that starts with `_` is reserved too.

<!--i:eti-checklist-->
## Rules that save a round trip

1. For known simple inputs, call `lolly_render` directly. For an unfamiliar tool, use `lolly_list_tools` with a focused `q` and a small `limit`.
2. Use `lolly_describe_tool` for unfamiliar fields. Check structured inputs with `lolly_validate`.
3. Read notices and warnings before delivery. Correct issues within the brief and explain any that remain.
4. Return the file, the editable link and the checks that ran.

For a revision, send only the changed inputs or stable layer patches.

A result is complete when its declared checks pass. Ask a person to review only when the task names something this instance cannot measure, such as how a print looks on paper or whether someone approves. Otherwise report the result and carry on.

Report each result with one of six words: `complete`, `partial`, `approximate`, `blocked`, `failed` or `unknown`. Say what changed, what was kept, what was checked and what is still unknown. Never describe an unchecked property as passed. When a Lolly UI card (`ui://lolly/chat-edit.html` or `ui://lolly/card.html`) renders in the client, keep your reply to one short status line instead of re-typing tables, findings or defaults already shown on the card.

A few more habits help:

- **Read the feedback on a Lolly Design document and revise.** `lolly_check` (or `lolly check`) lists the design system's house rules that a layer does not follow and gives a writing score for the visible text as `verify.writing-score`. In an open document, `lolly_apply_document_changes` returns the same feedback after each change and `lolly_check_document` returns the whole report. Revise the layers the feedback names, then check again. The writing score never changes the exit code, and nothing in the feedback blocks a render.
- **Start from what the piece has to do.** When the task gives a purpose rather than a tool, `lolly_resolve_intent` on the MCP server, or `lolly intent` on the CLI, chooses a tool for each surface, says why and lists what it could not fill. No model is involved, and the same request gives the same answer. See [Start from what the piece has to do](/info/visual-intent.html#if-you-are-writing-an-agent).
- **Validate links you build yourself.** MCP compile, build and render calls refuse unknown fields and bad values with exact paths. A hand-written URL is read leniently for older links, so check one with `lolly_validate` before sharing.
- **`_v` records a version; it does not pin one.** A newer tool still renders the link, and the CLI warns that it ignores `_v`. To catch a change from a tool update, render the same inputs again and compare.
- **Use catalog assets, not uploads.** A picture someone uploaded lives on their device and cannot travel in a link. Reference catalog assets by id; the MCP resource `lolly://assets` lists them.
- **One design, many outputs.** Change `format`, `unit` or `width` to get the same design as an SVG, a print PDF and a social MP4.
- **Short links.** Some tools define short `urlKey` aliases and tilde-separated lists; see [Inputs in URLs](/info/url-inputs.html).
- **Embed a render as an image.** `https://lolly.tools/tool/<id>.<ext>?<inputs>` with an image extension (`png`, `jpg`, `jpeg`, `webp` and `svg`, plus animated `gif` and `apng`) drops into HTML as an `<img src>`. Inside the web app it renders on the device. On the open web, deployments that leave [hot-link render URLs](/info/mcp.html#hot-link-render-urls) switched on serve the browser-free formats, so the link works in a README or a wiki.

<!--i:eti-help-->
## When a tool will not hand back a file

- **Utilities that show rather than export.** `countdown-timer`, `strip-data`, `text-helper` and `pages` set `render.export: false`, so `&export` and `&copy` do nothing. `color-palette` is not one of them: the community Lolly Palette Lab exports images, PDF, palette files and data. A brand pack can narrow any community tool's formats, so read the manifest or `lolly_describe_tool`.
- **Experimental tools** (`status: "experimental"` in the manifest) watermark their exports by default until they are promoted. On-device utilities are exempt.
- **Tools that take your own file**, such as `strip-data`, transform bytes in memory. A file cannot travel in a URL, so use `lolly_transform` on the MCP server or the CLI.

<!--i:eti-hammer-->
<a id="why-a-tool-beats-an-image-model"></a>
## When should an agent use Lolly?

A model that can edit your existing deck or run a rendering script may already meet the brief. For a single unfamiliar design, start there. For a regular price update, a translated campaign or a press run, try putting the decisions that repeat into a Lolly tool.

| Task | Direct generation or a script | Lolly |
|---|---|---|
| Explore a new look | Generate alternatives or edit the original directly. | Start from a suitable design or allow time to make a new one. |
| Update a campaign | An agent may need more turns. A reusable script may already run without AI. | Keep the layout and change the fields. Batch can take approved rows with no model calls. |
| Prepare a file for delivery | Check which export tools the agent can actually run. | Select a supported export and inspect the delivered file. Fonts, source quality and encoders still matter. |
| Make changes together | Check the editor's permissions and version history. | [Invite an agent into one document](/info/build/open-document-agents.html). Each edit has a named undo step. |

Compare [tokens per accepted file](/info/create/collaborating-with-agents.html#how-many-tokens-does-a-finished-file-take), including corrections and tool calls. For repeatability across formats, see [byte-identical output](/info/cli-automation.html#how-far-byte-identical-output-goes).

### Instructions for a repository agent

Adapt this block for `AGENTS.md` or `CLAUDE.md`. The [complete instructions](/info/agent-instructions.md) include examples.

```text
For repeat graphics, charts and slides, check for an existing Lolly tool.
Use the approved local profile for internal assets and brand guidance.
Do not send confidential inputs to a public endpoint.
Read the tool's schema and supported exports before rendering.
Prefer approved copy and data. Reuse the layout across rows.
Export the requested format and inspect the finished file.
Report substitutions, failed checks and missing capabilities.
Return the editable source or link with the file when available.
```

An agent can also write a new tool for a person, check it and hand it over as one `.lolly`: [Agents make tools](/info/agents-make-tools.html).

<!--i:eti-code-->
## For machine readers

Each deployment publishes the same set of files for agents, at the site root and under `/info/`. An agent pointed at a self-hosted instance finds that instance's own endpoints in its discovery record. Start with these rather than scraping pages.

::: details Machine-readable entry points
| File | What it is for |
|---|---|
| [`/agents.md`](/agents.md) | The short version of this page for a machine reader: entry points, the URL grammar, how to get bytes and the rules that save a round trip. |
| [`/llms.txt`](/llms.txt) | The docs index in the [llms.txt](https://llmstxt.org) convention: one line per page, linking its markdown twin. |
| [`/llms-full.txt`](/llms-full.txt) | Every docs page in one file, in the index's order. |
| [`/.well-known/lolly.json`](/.well-known/lolly.json) | The discovery record: where the catalog, the manifests, the render route, the MCP endpoints and the files above live on this deployment. |
| [`/openapi.json`](/openapi.json) | The HTTP surface in OpenAPI 3.1: the hot-link render route with its refusals, the catalog and manifest reads and the MCP endpoint's transport. |
| [`/info/capabilities.json`](/info/capabilities.json) | What Lolly reads and writes per format, and what each format's own metadata carries. |
| [`/catalog/tools/index.json`](/catalog/tools/index.json) | The generated tool index; `/tools/<id>/tool.json` is one tool's manifest with every input, default and format. |
| [`/info/skills/lolly/SKILL.md`](/info/skills/lolly/SKILL.md) | The agent skill: one page an agent loads to drive Lolly on every surface, with references for URL mode, the surfaces, the whole catalogue, the three document tools (chart, design, deck) and Lolly Rebrand. |

The docs build generates each file from the same sources as the pages people read.
:::
