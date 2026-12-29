# Collaborating with agents

You do not need a new subscription, a developer setup or a prompt-engineering habit to use AI models and agents well with Lolly. Whether you work on an iPhone between meetings, in Chrome on a work laptop, offline on a Mac or PC with free local models, inside a chat window you already pay for, or across a shared team workspace on Lolly Work, the partnership works the same way: you direct the piece, a model handles the repetitive drafting or tidy-up, and Lolly draws the finished file in your design system.

No image generator guesses at your typography or redraws your logo from memory. Every output is a real Lolly tool state or Lolly Design document that you can open, inspect, undo and adjust by hand.

::: note Looking for protocol schemas, CLI flags or server setup?
This guide is for creators, designers, marketers and team leads putting everyday devices and assistants to work. For JSON-RPC endpoints, URL grammar, CLI automation and MCP tool schemas, see **[AI Agents](/info/build/ai-agents.html)** in Automate.
:::

<!--i:eti-layers-->
## What you bring, what the model brings and what Lolly holds steady

Most AI creative tools blur three very different jobs into one prompt box and hope the pixels turn out right. Lolly keeps those three jobs separate so each participant does only what each does best:

::: cols
### What you bring

- **The brief and audience:** why this card, chart, slide deck or campaign drop exists and who needs to read the message.
- **Taste and editorial judgement:** choosing which headline carries the point, which colourway suits the moment and which crop flatters the subject.
- **The final call:** previewing options side by side, undoing anything that misses the mark and deciding what ships.

### What the model brings

- **Drafting and structuring:** turning rough meeting notes into three headline options, tidying messy CSV exports into chart columns or translating campaign rows across locales.
- **Focused perception tasks:** lifting a portrait or product cutout from a background, reading text off a whiteboard photo or turning a voice memo into timed captions.
- **Proposed layer edits:** duplicating a slide layout to try a tighter hierarchy or trimming overflowing cells in a batch matrix.
:::

**What Lolly holds steady** is everything that makes your brand recognisable and your files trustworthy:

- **Your active design system:** approved typefaces, colour tokens, tint ramps, spacing rhythm and light or dark surface pairings from **[Lolly Design System Setup](/info/create/brand-studio.html)**.
- **Exact geometry and safe zones:** logo placement, clear space, aspect-ratio size sets, print bleed, crop marks and responsive text fitting.
- **House rules and contrast checks:** automated APCA contrast measurements, required brand rules and visible writing feedback in **Before you export**.
- **Honest provenance:** tamper-evident **[Content Credentials](/info/trust/content-credentials-identity.html)** that distinguish deterministic layout and plain cutouts from AI-generated audio, upscaled pixels or model-written copy.

<!--i:eti-layers-->
## How many tokens can you save?

Imagine a tour with ten stops. Each city needs a matching card. Once you have a design in Lolly, the only thing that changes is the headline. If you already have the words, paste them into [Lolly Batch](/info/create/batch.html) and export all ten cards **without a model call**.

If you want a model to write the headlines, ask for just the words. Here is the difference in **model output tokens** for a simple example.

| What the model writes | One card | Ten cards |
|---|---:|---:|
| A complete SVG for each city | 72 | 720 |
| Only the headline for each city | 4 | 40 |
| Nothing, because you supplied the copy | 0 | 0 |

That saves **680 output tokens** across ten cards when you switch from full SVGs to headlines. Lolly handles type, colour, positioning and export. If your current workflow already fills a template from a spreadsheet without AI, you already spend zero model tokens on that step.

::: details How to check the counts
Compare the headline `Meet us in Leeds` with this one-line SVG containing the same words.

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#123456"/><text x="600" y="315" text-anchor="middle" font-size="72" fill="white">Meet us in Leeds</text></svg>
```

Count each string separately with the `o200k_base` tokenizer, without a trailing newline. Repeat with London, York, Manchester, Liverpool, Bristol, Birmingham, Cardiff, Glasgow and Edinburgh in place of Leeds. Each pair gives the same counts.

These are sample text outputs. They exclude prompts, tool definitions, message formatting, tool results and retries. Image generators may charge per image. To compare total usage, run the same brief both ways and add up the input and output tokens across all turns, including setup. A long tool description can outweigh the saving on a single card.
:::

### How many tokens does a finished file take?

A poster can look right on screen and still come back from the printer for missing bleed. If the words and artwork are approved, set the bleed and export again. That costs rendering time and a print check, but you can do it without another model call.

Agree on what counts as a pass before comparing workflows. Here are three example briefs. Choose a tool that offers the format you need.

| Delivery brief | What to set in Lolly | What to check in the finished file |
|---|---|---|
| A4 poster for a printer asking for 3 mm bleed | Choose [Print PDF](/info/create/exporting.html#print), the printer's CMYK press profile and 3 mm bleed. Extend the artwork past the trim edge. | Run the printer's preflight checks. Confirm the trim size, artwork in the bleed area, colour separation and legibility of small type. |
| 10 seconds of motion at 3840 × 2160 and 60 fps | Set the size, duration, [frame rate and codec](/info/create/exporting.html#video). The browser and encoder can limit what you get. | Inspect the dimensions, duration and frame timing. Expect 600 frames. Watch for repeated frames during motion and check sound stays in sync. |
| A stereo excerpt from a 48 kHz WAV | Trim the uncompressed source in [Lolly Audiogram](/info/create/exporting.html#audio). Export WAV with fades off and volume unchanged. | Check the sample rate, both channels and the cut points. Compare the samples with the source excerpt and listen for clicks. |

Start with the export card or the CLI’s `--export-report` to see what Lolly measured in the file. Use a print preflight tool or media inspector for requirements the report leaves unverified.

**Count every attempt.** Give each workflow the same source material, delivery brief and retry limit. Record the model version and tools it can use. An agent with a suitable renderer may pass on the first try. Check creative quality separately with a reviewer.

Divide all input and output tokens, including failed attempts and corrections, by the number of accepted files. For example, if ten posters use 8,000 tokens and nine pass, that is about **889 tokens per accepted poster**. If none pass, report the unmet requirement. Show the first-pass rate, rendering fees and human review time alongside the token count.

For a team on Lolly Work, count the time to agree on settings and approve a sample once, then track corrections and review time on each batch. Compare those figures with the same batch made individually.

### Run a fair production comparison

Start with the [production calculator](/info/#savings). Its campaign example uses editable assumptions about tokens per draft, copy reuse, hours and acceptance. The ten SVGs above measure a separate text example. They cannot predict the cost of producing a customer reference PDF. Here, AI tokens measure model usage. Design tokens store choices such as colour. Access tokens grant permission.

Test the same files with a current model and its normal tools, an existing script or template, and Lolly with and without agent assistance. Give each route the same data, fonts, time limit and delivery requirements. If a route cannot make the requested format, record that outcome. A screenshot of a slide cannot pass a request for editable text.

| Sample brief | Review before accepting |
|---|---|
| Adapt a 12-slide deck to a second design system | Check editability, type substitution and overflow on every slide. |
| Produce 50 cards from a spreadsheet | Match every row, including the longest names. Check margins, contrast and logo use. |
| Update one series in a chart five times | Compare every value, unit and legend with the source after each edit. |

Record first-pass successes, final accepted files, time to delivery and operator minutes. Keep first setup separate. Include provider fees for non-text generation, hosting and human review. Publish the model, version, date, tool versions, brief, retry cap and source files with any result you share. Only compare cost per 100 accepted outputs where at least one file passed. Label extrapolations.

[Reproduce the ten-card text count](https://github.com/lolly-tools/lolly/blob/main/scripts/count-card-tokens.mjs) with the pinned tokenizer in the script instructions. It makes no model calls.

### How much does it cost to localise a training video?

Start with an approved lesson. Keep the images, scene order and soundbed fixed. Translate the text and record the narration for each target language. Reusing the edit can reduce production time even when both workflows use exactly the same number of AI tokens.

Choose **Training videos** in the [production calculator](/info/#savings). This planning example starts with ten approved five-minute lessons and eight target languages. That gives 80 translated videos, or 400 finished minutes. The original lessons are outside the estimate.

| Labour per finished minute | Edit each version separately | Reuse the approved layout in Lolly |
|---|---|---|
| Translate the script and on-screen text | 3 min | 3 min |
| Record narration | 2 min | 2 min |
| Edit and align visual cues | 8 min | 3 min |
| Check language, timing and sound | 2 min | 2 min |
| Total | 15 min | 10 min |

These are editable assumptions. At USD 60 per hour, five minutes less work per finished minute would save **33 hours and 20 minutes**, or **USD 2,000** before setup. If your current editor already reuses the timeline just as effectively, set both editing times to three minutes. The saving falls to zero. Include any voice service, licensing, rendering and hosting fees separately.

The example budgets one 1,000-output-token draft per lesson and target language on each side. That is 80,000 output tokens each. Replace those numbers with actual usage, including input, retries and corrections. Set calls to zero for supplied translations. The example makes no claim about a particular model's translation accuracy or video generation cost.

**Check the finished lesson against the approved one.** Ask a fluent reviewer to compare names, numbers, warnings and the order of instructions. Watch for new or omitted steps, clipped text and cues that move ahead of the spoken instruction. Listen for narration masked by the soundbed. Inspect the [exported video](/info/create/exporting.html#video) before counting it as accepted. A consistent layout cannot verify a translation.

### How much work does it take?

| Who is making the cards? | Set up once | For each run |
|---|---|---|
| One person on lolly.tools | Pick a tool, set the colours and type, then check one card. No account needed. | Edit one headline and export, or choose **Make many versions** and paste the rows. |
| A team without a shared server | Agree on a design and column names. Share the editable link and the design system with each contributor. | Each contributor opens the design, checks the version and imports their rows. Circulate changes by hand. |
| A team with [Lolly Work](/info/start/organisation.html) already running | An administrator makes the tools and design system available. Give reviewers access to the shared project. | Sign in, load the rows and review exceptions together. Ask an agent to shorten only the headlines that overflow if policy permits. |
| An organisation starting a new Lolly Work instance | An operator [chooses a deployment](/info/operate/deployment.html), configures access and publishes the tools and design system. Test with one team. | Follow the same shared review process. The operator also maintains the service, updates and backups. |

**Lolly Work changes who manages the design and access.** The same ten headlines still take 40 output tokens. The team can reuse approved settings and resolve changes in one place. To estimate the effort for your organisation, time the first setup separately from the next batch and include review and corrections in both runs.

<!--i:eti-table-->
## Start with what you already own

Pick what is already in your pocket or on your desk right now for the fastest path with zero extra accounts:

| What you already have | Fastest way to start today | Where it runs and what stays local |
|---|---|---|
| **iPhone or iPad** | Trigger tools with **Siri** or **Apple Shortcuts**, lift subject cutouts and read camera text with Apple Vision on your device, and open shared `/t/qr-code` links straight into Lolly Mobile. | Cutouts, text reading and layout run on the phone or tablet; no private camera roll upload is required. |
| **Google Pixel or Samsung Galaxy phone** | Use on-device Android **AICore** and **ML Kit** text reading and subject cutouts, then edit and export in your mobile browser or the Android app. | Camera cutouts, text extraction and template rendering stay on the phone. |
| **Chrome or Edge on any laptop** | Open your browser's built-in assistant sidebar (**WebMCP**) on an active Lolly tab to inspect and co-edit the open canvas, and check **Settings > This device** or **Settings > Preferences > Available offline** for local model packs. | The browser assistant acts inside your active tab session; downloaded offline models run locally on WebGPU or WASM. |
| **A Mac or PC with no AI subscription** | Download free verified models under **Settings > Preferences > Available offline** (speech, captions, text reading, cutouts, rewording), or run a free local LLM in **Ollama** (`127.0.0.1:11434`) or **LM Studio** (`127.0.0.1:1234`) with **Ask an agent** in Lolly Desktop. | Zero cloud sign-in and zero per-token bill; prompts, drafts and media stay on your own computer. |
| **Any chat window (Claude, ChatGPT, Gemini, Z.ai, Le Chat, Open WebUI)** | Connect Lolly's open MCP endpoint (`https://lolly.tools/api/mcp`) for rendered files plus editable links, or paste your brand skill or the [web chat prompt](/info/build/mcp.html#any-web-chat) into any text-only chat and ask for a shareable `/t/card` or `/t/chart` URL. | Text-only URL handoffs render in your browser on open; MCP calls send only the structured fields you ask the assistant to render. |
| **Coding and desktop agents (Claude Code, OpenAI Codex, Google Gemini CLI, GitHub Copilot, Cursor, VS Code)** | Install the official Lolly plugins and skills (`integrations/claude`, `integrations/chatgpt`, `integrations/codex`, `integrations/gemini`, `integrations/copilot`), pair with **Ask an agent** in Lolly Desktop or run the local `lolly` CLI. | Uses the coding agent subscription or local CLI you already run, with every Design edit recorded as one named undo step. |
| **A team workspace on Lolly Work** | Create time-limited, revocable agent invitations scoped to one open document, one project folder or your personal account, mention `@agent` in canvas or Batch Matrix threads, and rely on workspace AI policy. | Scoped to your own permissions on your organisation's server, logged in the audit trail and governed by administrator AI policy. |

<!--i:eti-camera-->
## On your phone or tablet

Some of the best raw material for a post, an event recap or a field report starts on a phone: a product photo on a studio table, a whiteboard sketch after a workshop, a thirty-second voice note in a quiet hallway or a draft link a teammate drops into Messages or Slack.

### Open a tool with Siri or Apple Shortcuts

Every Lolly tool state can travel as an HTTPS link or as an installed-app `lolly://` deep link. In **Share > Link options**, turn on **Open in the installed app** to copy a `lolly://` address with every input intact ([Sharing your work](/info/create/using.html#sharing-your-work)).

- **One-tap or voice capture:** Save a Shortcut on your Home Screen or give the Shortcut a spoken Siri phrase such as *"New event card"* or *"Clipboard QR code"*. Pass the clipboard text or a dictated sentence into `lolly://tool/card?kind=message&heading=...` so Lolly Mobile opens ready to export.
- **Morning briefing cards:** Chain an Apple Shortcut that reads today's calendar items into a Lolly Agenda or Card deep link, then review and AirDrop the finished graphic in seconds.

### Lift cutouts, read text and caption voice clips on the device

Modern phones carry dedicated neural hardware for photography, speech and text recognition. Lolly works with those capabilities on your device so private photos and recordings do not have to be sent to an outside web converter first:

1. **Subject cutouts without uploading private photos:** Snap a portrait, a speaker headshot or a product sample on your iPhone, iPad, Pixel or Galaxy phone. Lift the subject cleanly using your phone's built-in subject cutout (Apple Vision on iOS and iPadOS, or ML Kit subject segmentation on Android) or Lolly's own on-device **Background removal** in **[Assets](/info/create/using.html#assets-your-library)**. Because background removal computes an alpha mask and preserves your original RGB pixels, your photo stays private and keeps its colour profile.
2. **Whiteboards, receipts and printed notes into live fields:** Use your phone's on-device text reader (Live Text and Apple Vision on iPhone and iPad, AICore and ML Kit text recognition on Android, or **Read text** inside Lolly Assets and **[Utilities](/info/create/utilities.html)**) to pull bullet points or table numbers out of a camera shot and drop them straight into **Lolly Chart** or **Card**.
3. **Voice clips with timed captions:** Record a quick spoken update onto the **[sequence editor](/info/create/sequence-editor.html)** or open the **Audiogram** tool, then run on-device speech to text to turn your recording into timed subtitle words ready for muted social feeds.

### Finish an agent-drafted link on mobile with Compare looks

When an assistant or a colleague sends a `/t/card` or `/t/quote-card` link in Slack, WhatsApp or Messages, tap the link on your phone:

- The tool opens with every field already filled in and drawn in your active design system.
- Open **Find a look** (or the Design System switcher) and turn on **Compare looks** ([Find and compare a look](/info/create/brand-studio.html#find-and-compare-a-look)) to preview two colourways or light and dark surfaces side by side on your phone screen before you export or share to your camera roll.

<!--i:eti-globe-->
## In your browser with built-in and downloadable models

You do not have to install a desktop app to co-edit with an assistant or run local models offline. Modern browsers expose two capabilities that Lolly uses cleanly: page-scoped browser site tools and cached local model weights.

### Co-edit an open tab from your browser's assistant sidebar (WebMCP)

In Chrome, Edge and other browsers that support site tools (`navigator.modelContext` / `document.modelContext`), Lolly registers structured actions for the page you currently have open ([Site tools in the browser](/info/build/open-document-agents.html#site-tools-in-the-browser-webmcp)).

::: timeline
- <!--i:globe--> **Open your design or tool in Lolly.** Load a layout in **[Lolly Design](/info/create/design.html)**, a chart in **[Lolly Chart](/info/create/chart.html)** or a project folder in **Projects**.
- <!--i:sparkle--> **Open your browser's assistant sidebar.** Ask the assistant in plain words, such as *"Duplicate slide 2 and try a shorter two-line title"* or *"Find every layer with low contrast on this poster and fix the surface pairing"*.
- <!--i:people--> **Watch the edit in People.** On its first action, the browser assistant appears in the **People** pill tagged **AI agent**. Each edit uses Lolly's live validation, becomes one named undo step and returns the exact **Before you export** house-rule feedback so the assistant can self-correct clipped type or contrast warnings.
- <!--i:pause--> **Pause or close whenever you like.** Choose **Pause agent** or **Disconnect agent** in **People** at any point. Closing the tab or navigating away ends that browser session immediately.
:::

### Check hardware readiness and cache offline packs before a flight

Open **[Settings](/info/create/dashboard.html)** (`#/settings`) to see what your device already runs natively and what you can pack for offline travel:

- **Settings > This device** (`#/settings?tab=device`) gives a live, local readout of your browser, graphics adapter (WebGPU), memory, media codecs and built-in platform capabilities. Tasks backed by hardware and system APIs already on your machine need **`0 MB`** of extra model downloads.
- **Settings > Preferences > Available offline** (`#/settings?focus=offline-section`) lists every optional, checksum-verified on-device AI model on its own row with its exact download size: **Speech voices**, **Upscaling models**, **Background removal**, **Text recognition**, **Rewriter model** and **Ask matching model**.
- Before boarding a plane or working from a venue with patchy Wi-Fi, download the tools, guides and specific model rows you want. Once cached, cutouts, speech to text, voiceover synthesis, image upscaling and **[Ask Lolly](/info/create/ask.html)** run with no internet connection at all.

<!--i:eti-monitor-->
## On your computer with local models and desktop agents

If you work on confidential launches, embargoed financial charts, regulated healthcare or legal material, or simply prefer not to pay for a cloud AI subscription, **Lolly Desktop** pairs directly with local model servers and terminal agents on your own Mac, Windows PC or Linux workstation.

### Zero-cloud co-editing with Ollama or LM Studio

**[Ollama](https://ollama.com/)** and **[LM Studio](https://lmstudio.ai/)** let anyone download and run capable open-weights language models for free on a modern laptop.

1. Start **Ollama** (listening on `127.0.0.1:11434`) or **LM Studio's** local server (listening on `127.0.0.1:1234`) with a model that supports structured output or tool calling.
2. Open a layout in **Lolly Design** inside Lolly Desktop and choose **Ask an agent** from the Lolly menu.
3. Lolly checks `127.0.0.1` only when you open the panel, lists the models your local server holds and asks for your one-time confirmation before sending a request.
4. Type what you want changed, such as *"Turn these five speaker bullets into a two-column agenda grid using our subtitle and body styles"*. Your prompt and document structure go only to `127.0.0.1` on the same computer. No cloud login is needed, no Lolly server sits in the path and private drafts stay on your disk.

You can also connect local models through **[Open WebUI](/info/build/mcp.html#open-webui)** pointed at a local Lolly MCP server (`pnpm run mcp:http`), giving a self-hosted browser chat full rendering and inspection tools over your local machine.

### Pair Claude Code, Codex, Gemini CLI, Copilot, Cursor or VS Code

If you or your engineering teammates already use a coding or desktop agent, Lolly meets that tool where it already lives:

- **Official integrations and skills:** Lolly ships ready-to-use configurations and skill bundles for Claude (`integrations/claude`), ChatGPT (`integrations/chatgpt`), OpenAI Codex (`integrations/codex`), Google Gemini (`integrations/gemini`) and GitHub Copilot (`integrations/copilot`), alongside the portable Agent Skills under `skills/lolly/` and your own **[Brand skills](/info/build/brand-skills.html)** exported from **Design System Setup > Skills** (`#/start?area=skills`).
- **Ask an agent in Lolly Desktop:** Open **Ask an agent** in Lolly Design to send a focused request to an installed CLI agent (**Claude Code**, **Codex**, **Gemini CLI** or **GitHub Copilot CLI**). Before the first run, the panel states clearly which provider receives the request and whose signed-in plan pays. The agent runs inside an empty temporary folder without shell or filesystem access, and uploaded personal photos are omitted from the read model ([Ask an agent in the desktop app](/info/build/open-document-agents.html#ask-an-agent-in-the-desktop-app)).
- **Live MCP pairing on the desktop:** Turn on **Allow AI control on this device** under **Connect an AI agent** in Lolly Desktop so an agent running Lolly's local MCP server in **Cursor**, **VS Code** or a terminal can inspect layers, look at a labelled coordinate grid (`lolly_live_look`) and co-edit alongside you in real time.

### Why agent edits in Lolly are safe to try

Handing a design file to a script in traditional software often feels risky because a bad edit can flatten layers or bury your work under fifty silent changes. Lolly prevents that in three ways:

- **One turn equals one named undo step.** Every `lolly_live_apply` or **Ask an agent** reply is recorded in **History** as a single step carrying the agent's name and change label. One press of `Cmd-Z` or `Ctrl-Z` reverts the entire turn cleanly, and an agent is refused if it ever tries to undo a newer human edit.
- **Your simultaneous edit wins.** In **Ask an agent**, if you keep editing the canvas while a local or cloud agent is thinking, Lolly protects your newer work rather than letting a stale response overwrite your layers.
- **House-rule feedback travels back automatically.** After every applied change, Lolly returns any new or changed findings from your design system's house rules (such as an unapproved colour pairing, all-caps headline or clipped text frame) together with the visible writing score, so the agent can fix its own slip on the next turn without blocking your canvas.

<!--i:eti-chat-->
## With any frontier chat model

When you are brainstorming copy in **Claude**, **ChatGPT**, **Gemini**, **Z.ai (`chat.z.ai`)**, **Le Chat** or **Open WebUI**, you have three concrete ways to turn that conversation into finished, on-brand artwork. Pick the one that matches what your workplace or device allows. For step-by-step setup, see [Gemini web app](/info/build/mcp.html#gemini-web-app), [Z.ai and GLM](/info/build/mcp.html#z-ai-glm) and [any web chat without custom MCP](/info/build/mcp.html#any-web-chat).

### Worked example A: Connected MCP chat that hands back a file and an editable link

Use this path when your chat app supports MCP connectors (Claude Desktop, Claude.ai custom connectors, Cursor, Open WebUI or Claude Code). Connect Lolly's open endpoint once, with no token or account:

```text
https://lolly.tools/api/mcp
```

Then give the chat a real creative job:

> *"We are announcing our autumn release at 09:00 UTC. Make a 1080 x 1080 release card with the version tag v1.2.6, the heading 'Your brand, every device', and a short subheading about working with local and cloud agents. Return the PNG and the editable Lolly link."*

Behind the scenes, the assistant lists the matching tool (`card`), reads its exact input schema (`lolly_describe_tool`), renders the image (`lolly_render`) and hands back two things:

1. **The finished image or vector file**, drawn with your design system's exact typefaces, colours and logo clear space.
2. **The editable link**, so you can click straight into Lolly to tweak a word, switch colourways or export a print PDF without re-prompting the chat.

### Worked example B: Invite a chat assistant into a live document you have open

[Invite the agent from Share](/info/build/open-document-agents.html#invite-an-agent-from-share) and give it edit access. For example, ask it to read four slides, tighten each headline to six words and keep the deck’s existing typography. You can review each edit in the document history.

### Worked example C: Zero-plugin URL handoff on a locked-down browser or mobile chat

Sometimes you are in a mobile chat app or on a corporate browser where plugins and custom MCP connectors are blocked. Because every Lolly template tool is driven by URL parameters, **any plain text chat** can still draft ready-to-open Lolly artwork:

1. Open **Design System Setup > Skills** (`#/start?area=skills`) and press **Copy as one file** on your brand skill (or press **Share > Agent instructions** inside the tool you plan to use).
2. Paste that guidance into any chat window along with raw notes or a CSV table, and ask for Lolly links:

```text
https://lolly.tools/t/card?kind=release&size=square&version=v1.2.6&heading=Your+brand%2C+every+device&subheading=Local+and+cloud+assistants+on+one+design+system
```

```text
https://lolly.tools/t/chart?chartType=bar&heading=Signups+by+channel&data=Channel%2CSignups%0AWeb%2C420%0AMobile%2C310%0APartners%2C195
```

3. Click either link. Your own browser renders the card or chart locally in your active design system, with nothing sent to an external rendering service and nothing installed.

<!--i:eti-users-->
## Connected to Lolly Work with your team

When your organisation runs **[Lolly Work](/info/start/organisation.html)**, agent collaboration fits into the same permissions, shared projects, comment threads and compliance controls your team already uses ([Invite an agent](/info/build/document-agents.html)).

### Pick the narrowest invitation scope for the job

Every personal Lolly Work agent invitation acts under your own current permissions for a fixed duration (**1 hour**, **24 hours** or **7 days**), shows its connection key only once and can be revoked at any moment from **Settings** (`My Agents`) or the room's agent list:

| Scope | Where you create the invitation | Best for | What the agent cannot touch |
|---|---|---|---|
| **One open document** | **Collaboration settings > Invite agent** (or **People with access**) inside a shared document | Live layout revisions, slide polishing or copy tightening alongside teammates in one session | Any other document, project folder, team roster or workspace setting |
| **One project folder** | Open a shared project and choose the **Agents** tab | Organising campaign deliverables into subfolders, creating draft sessions or uploading verified assets for one launch | Other team projects, deleting or renaming project items, or changing member access |
| **Your personal account** | Open **Ask Lolly** (or **Settings**) and choose **Invite agent** | Searching your accessible projects, validating inputs, submitting batch renders or checking render jobs across your work | Administrator controls, approvals sign-off, passwords, tokens or live room co-editing |

### Tag `@agent` in canvas comments and Batch Matrix exception cells

Creative teams rarely work alone with an assistant. In a shared Lolly Work session or **[Content Matrix](/info/create/content-factory.html)**:

- **In a shared Design document:** Pin a comment to a slide frame or headline layer and mention `@agent` alongside a human reviewer, such as *"@agent trim this German headline by fifteen characters so it clears the badge, then @maya for final wording"*.
- **In Lolly Batch (`#/batch` > Exceptions):** After automated auto-fit runs across sixty campaign variants, open **Exceptions** so you only look at the four cells that still clip or flag a warning. Click a cell's comment pin and tag `@agent` to propose a shorter detached cell override right inside the thread ([Review only the Exceptions](/info/create/content-factory.html#step-4-review-only-the-exceptions)).
- **Clear visibility in People and your inbox:** Everyone in the room sees the invited assistant in **People** tagged **AI agent** with the name of the teammate who invited that assistant. Replies and review handoffs surface in thread filters (**Involving me**, **Unread**) and member notices (**Needs you** / inbox review items), while formal **[Approvals](/info/manage/approvals.html)** always remain a human decision: an agent has no tool to approve a release or impersonate a reviewer ([Input, not impersonation](/info/trust/input-not-impersonation.html)).

### Stay within organisation AI policy automatically

In regulated industries, creative leads should never have to guess which AI features are cleared for production work. Lolly Work administrators control a workspace-wide **[AI policy](/info/manage/managed-ai.html)** (`policy.ai`):

- Managed AI starts **off by default** until an administrator enables reviewed capabilities (such as `speech`, speech recognition, `upscale`, `matte`, `ocr`, `depth`, `reword` and `agents`).
- Connected web and desktop apps hold a short 60-second policy lease. If an organisation disables `agents` or model downloads, **Ask an agent**, **Allow AI control** and unapproved model rows turn off cleanly across managed apps without breaking deterministic tools, templates or manual exports.
- Every workspace agent connection, tool call and revocation is recorded in the console's **Agents** view and hash-chained audit log, attributed separately to the agent and the inviting member.

<!--i:eti-shield-check-->
## Privacy, creative rights and Content Credentials

Collaborating with models and assistants in Lolly never means giving up visibility into where your data goes or how your exported files are labelled.

### What stays on your device versus what crosses an invitation

- **Never leaves your device by default:** Opening `/t/qr-code` links, running tools in the browser or desktop app, lifting cutouts, reading text from images, running downloaded **Available offline** models and talking to **Ollama** or **LM Studio** on `127.0.0.1` keep every byte on your own hardware.
- **Crosses only when you ask:** When you connect a cloud assistant over MCP, invite an assistant from **Share**, or run **Ask an agent** with a cloud CLI (such as Claude Code or Codex), Lolly sends only the structured tool inputs or the open document's layer read model to the provider you chose. Personal uploaded image bytes are left out of live document reads, and no Lolly server logs your prompts in **Ask an agent** ([Privacy Policy](/info/trust/privacy.html)).
- **Hosted deck and file calls:** Calling hosted MCP file tools such as `lolly_rebrand` or `lolly_read` on `lolly.tools/api/mcp` sends that deck to the endpoint in memory for that single request and stores nothing afterwards. For confidential decks, run `lolly rebrand` locally or point your assistant at a local MCP server.

### Creative rights and honest Content Credentials

When you export a finished piece, Lolly checks asset licences and attaches **[Content Credentials](/info/trust/content-credentials-identity.html)** (C2PA) that state what happened without over-claiming or hiding AI involvement ([Generated once, rendered the same](/info/trust/ai-features.html)):

- **Deterministic layout and plain cutouts stay plain edits.** Having an agent fill a chart's data table, adjust layer positions in Lolly Design, or remove a photo's background does **not** invent synthetic pixels. Lolly records the design system, colourway and any brand skills the agent followed (*Guided by*), without slapping a false "AI-generated image" badge onto human photography or vector typography.
- **Invented media is disclosed automatically.** If a piece includes on-device synthetic speech, upscaled pixels, model-rewritten copy you accepted, or an image generated in an outside model such as Gemini or OpenAI that entered Lolly with an AI credential, that ingredient chains into the export's Content Credentials so **[Lolly Verify](/#/verify)** reports its exact AI origin.
- **Asset licences still guard the calendar and export.** Even when an agent assembles a campaign batch, Lolly checks every referenced photo, font, music track and partner logo against **[Creative rights and credits](/info/trust/creative-rights.html)** so required attributions travel with the file and expired assets are flagged before publication.

<!--i:eti-map-pin-->
## Where to go next

- **[Working together](/info/create/collaborate.html)**: device-to-device private collabs and live team sessions in Lolly Work.
- **[Content Matrix and Campaign Factory](/info/create/content-factory.html)**: scale one story table across channels, languages and colourways, then triage exceptions with teammates and `@agent`.
- **[Lolly Design System Setup](/info/create/brand-studio.html)** and **[Brand skills](/info/build/brand-skills.html)**: set your tokens, house rules and portable skills once so every assistant works on brand.
- **[AI Agents](/info/build/ai-agents.html)** and **[MCP Server](/info/build/mcp.html)**: technical reference for MCP endpoints, CLI commands, URL parameters and custom automation.
- **[Generated once, rendered the same](/info/trust/ai-features.html)** and **[Input, not impersonation](/info/trust/input-not-impersonation.html)**: how Lolly draws the line between deterministic rendering, AI ingredients and human authorship.
