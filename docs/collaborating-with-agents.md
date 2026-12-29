# Collaborating with agents

Use the AI model you already have to write copy, fill in a chart or edit an open design. Lolly draws the file in your design system, and you can change or undo every edit.

::: try year-in-review-deck pull-quote ticket-sales-line
:::

<!--i:eti-chat-->
## Ask a chat for a finished file

::: steps
- <!--i:eti-link--> **Connect the chat** Add `https://lolly.tools/api/mcp` as an MCP connector. It needs no account and no token.
- <!--i:eti-pen--> **Ask for a piece** "Make a 1080 x 1080 release card for v1.2.6 with the heading 'Your brand, every device'."
- <!--i:eti-download--> **Take the file and the link** The link opens the same card in Lolly, where you can change a word or the colourway.
:::

[Connect a client](/info/mcp.html#connect-a-client) has the steps for Claude, ChatGPT, Cursor and the others.

<!--i:eti-table-->
## Start with what you already own

| You have | Do this |
|---|---|
| Claude, ChatGPT, Le Chat, Open WebUI or another chat with connectors | [Connect the chat](/info/mcp.html#connect-a-client) and ask for a file. |
| A chat that blocks connectors | [Ask for a Lolly link](#ask-for-a-link-when-connectors-are-blocked). |
| Claude Code, Codex, Gemini CLI, Copilot, Cursor or VS Code | [Connect Lolly's MCP server](/info/mcp.html#connect-a-client) or use the [command line](/info/cli.html). |
| Ollama or LM Studio | [Edit an open design](#zero-cloud-co-editing-with-ollama-or-lm-studio) with no cloud account. |
| Chrome or Edge with an assistant in the sidebar | [Ask the assistant about the open tab](#co-edit-an-open-tab-from-your-browser-s-assistant). |
| A Lolly Work account | [Invite an agent](/info/work-document-agents.html) to a document, a project or your account. |

<!--i:eti-pen-tool-->
## Edit an open design with an agent

Open **Share → Invite an agent**, choose **Can edit** and paste the copied instructions into the agent. Your Lolly site needs an agent relay for this. [The full steps](/info/open-document-agents.html#invite-an-agent-from-share) are in the agent guide.

- The agent appears in **People** with an **AI agent** tag. **Pause agent** and **Disconnect agent** are in the same list.
- Each edit is one step in your history, with the agent's name. Undo removes the whole edit.
- An agent cannot undo a newer edit of yours.
- After each change, the agent gets the design system's house rules that the layer breaks, so the agent can correct them.

<a id="zero-cloud-co-editing-with-ollama-or-lm-studio"></a>
<!--i:eti-monitor-->
## Use a local model with no cloud account

[Ollama](https://ollama.com/) and [LM Studio](https://lmstudio.ai/) run a model on your own computer. The Lolly desktop app can send a request to either.

1. Start Ollama, or the local server in LM Studio, with a model loaded.
2. Open a layout in **Lolly Design** in the desktop app and choose **Ask an agent** from the Lolly menu.
3. Choose the model and allow the first request.
4. Type the change, such as "Turn these five speaker bullets into a two-column agenda".

The request and the document stay on your computer. **Ask an agent** also works with Claude Code, Codex and Gemini CLI. Those requests go to the provider, and your plan with the provider pays for them.

<!--i:eti-url-->
## Ask for a link when connectors are blocked

Every setting of a tool fits in a link, so any text chat can write one.

1. Open **Design System Setup → Skills** and press **Copy as one file**.
2. Paste the text into the chat with your notes or a table, and ask for a Lolly link.
3. Open the link. Your browser draws the piece.

```text wrap
https://lolly.tools/t/chart?chartType=bar&heading=Signups+by+channel&data=Channel%2CSignups%0AWeb%2C420%0AMobile%2C310%0APartners%2C195
```

[Open this chart](/t/chart?chartType=bar&heading=Signups+by+channel&data=Channel%2CSignups%0AWeb%2C420%0AMobile%2C310%0APartners%2C195)

<!--i:eti-gauge-->
## How many tokens can you save?

A tour has ten stops, and each city needs the same card with its own headline. Ask the model for the headlines only and Lolly does the layout. This table counts the model's output tokens.

| What the model writes | One card | Ten cards |
|---|---:|---:|
| A complete SVG for each city | 72 | 720 |
| Only the headline for each city | 4 | 40 |
| Nothing, because you supplied the copy | 0 | 0 |

If you already have the words, paste them into [Lolly Batch](/info/batch.html) and export all ten cards without a model.

::: details How to check the counts
Compare the headline `Meet us in Leeds` with this one-line SVG of the same words.

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#123456"/><text x="600" y="315" text-anchor="middle" font-size="72" fill="white">Meet us in Leeds</text></svg>
```

Count each string on its own with the `o200k_base` tokenizer, without a trailing newline. London, York, Manchester, Liverpool, Bristol, Birmingham, Cardiff, Glasgow and Edinburgh give the same counts. [The script that counts them](https://github.com/lolly-tools/lolly/blob/main/scripts/count-card-tokens.mjs) makes no model calls.

These are sample text outputs. They leave out prompts, tool definitions, tool results and retries. A long tool description can use more tokens than one card saves. For a full comparison, run the same brief both ways and add up the input and output tokens of every turn.
:::

::: details How many tokens does a finished file take?
Divide all input and output tokens, with failed attempts and corrections, by the number of files you accept. If ten posters use 8,000 tokens and nine pass, that is about 889 tokens for each accepted poster.

Agree what counts as a pass before you compare. Three example briefs:

- **A4 poster with 3 mm bleed.** Set [Print PDF](/info/exporting.html#print), the printer's CMYK profile and 3 mm bleed, with the artwork past the trim edge. Run the printer's preflight, then check the trim size, the bleed, the colour separation and the small type.
- **10 seconds at 3840 × 2160 and 60 fps.** Set the size, the duration, and the [frame rate and codec](/info/exporting.html#video). Expect 600 frames, and check for repeated frames and sound out of sync. The browser and the encoder can limit the result.
- **A stereo excerpt from a 48 kHz WAV.** Trim the source in [Lolly Audiogram](/info/exporting.html#audio) and export WAV with fades off. Check the sample rate, both channels and the cut points.

The export card, or `--export-report` on the command line, lists what Lolly measured. Use a preflight tool or a media inspector for the rest. Changing the bleed and exporting again needs no model call.
:::

::: details Run a fair production comparison
The [production calculator](/info/#savings) uses assumptions that you can edit. They are not benchmarks.

1. Test the same files with a current model and its normal tools, with an existing script or template, and with Lolly.
2. Give each one the same data, fonts, time limit, retry limit and delivery requirements. Record a format that one of them cannot make.
3. Record first-pass successes, accepted files, time to delivery, operator time and first setup. Add provider fees, hosting and human review.
4. Publish the model, version, date, brief and source files with the result.

Good briefs are a 12-slide deck moved to a second design system, 50 cards from a spreadsheet, and one chart series updated five times.
:::

::: details How much does it cost to localise a training video?
Keep the approved pictures, scene order and soundbed. Translate the text and record the narration for each language. The **Training videos** example in the [production calculator](/info/#savings) has ten five-minute lessons in eight languages, which is 400 finished minutes.

The example allows 3 minutes to translate, 2 to record and 2 to check each finished minute. Editing takes 8 minutes when each version is edited separately, and 3 when the layout is reused in Lolly. The totals are 15 and 10 minutes. At USD 60 an hour, the difference is 33 hours and 20 minutes, or USD 2,000, before setup.

These are assumptions that you can edit. If your editor already reuses the timeline as well, the saving is zero. Both sides use the same number of tokens in the example: 80,000 output tokens. Voice services, licences, rendering and hosting are extra.

Ask a fluent reviewer to compare each lesson with the approved one: names, numbers, warnings and the order of the steps. Check for clipped text, early cues and narration under the soundbed.
:::

::: details How much work does it take?
- **One person on lolly.tools** chooses a tool, colours and type once, with no account. For each run, edit a headline and export, or choose **Make many versions** and paste the rows.
- **A team with no server** agrees the design and the column names, then shares the link and the design system. Each person imports their own rows, and changes are sent by hand.
- **A team on [Lolly Work](/info/organisation.html)** gets the tools and the design system from an administrator. The team loads the rows and reviews the exceptions together.
- **An organisation with a new Lolly Work instance** also needs an operator, who [chooses a deployment](/info/deployment.html), sets up access, tests with one team and looks after updates and backups.
:::

<!--i:eti-shield-check-->
## What stays on your device

- **On your device:** opening links, using the tools, cutting out backgrounds, reading text from pictures, and working with downloaded models, Ollama or LM Studio.
- **Sent when you ask:** a connected agent gets the fields it fills in, or the layers of the document you invited it to. Pictures you uploaded are left out of live document reads.
- **Hosted file tools:** `lolly_rebrand` and `lolly_read` on lolly.tools get the whole deck for one request, in memory, and store nothing. For a confidential deck, run `lolly rebrand` or a local MCP server on your own computer.

The [privacy policy](/info/privacy.html) lists every request the app can make.

::: details Content Credentials for work made with a model
An export states what happened to the file. When an agent moves layers, fills in a table or cuts out a background, the file is not marked as AI-generated. The record includes the design system, the colourway and any brand skill the agent followed.

Synthetic speech, upscaled pixels, copy reworded by a model and pictures from an image model are marked, and [Lolly Verify](/#/verify) shows them. [What gets marked](/info/ai-features.html) has the full list. Asset licences are checked as for any other export. [Creative rights and credits](/info/creative-rights.html) explains them.
:::

<!--i:eti-users-->
## Agents in Lolly Work

An invited agent works with your own permissions for 1 hour, 24 hours or 7 days, and you can revoke the invitation in **Settings** at any time. The connection key is shown once.

| Invite the agent to | Start in | The agent cannot reach |
|---|---|---|
| One open document | **Collaboration settings → Invite agent** | Other documents, projects and settings |
| One project folder | The project's **Agents** tab | Other projects and member access. It cannot rename or delete project items. |
| Your account | **Ask Lolly → Invite agent** | Administrator controls, approvals, passwords and live co-editing |

An agent has no tool to approve a release. [Approvals](/info/work-approvals.html) are made by people.

::: details Mention an agent in a comment
Type `@agent` in a comment on a shared Lolly Design document, such as "@agent trim this German headline by fifteen characters, then @maya for final wording".

In Lolly Batch, open **Exceptions** to see the cells that clip or have a warning. Mention `@agent` in a cell's comment to ask for shorter text. [Review only the Exceptions](/info/content-factory.html#step-4-review-only-the-exceptions) has the steps. Replies are in the thread filters and in member notices.
:::

::: details Organisation AI policy
Managed AI is off until an administrator turns it on, one capability at a time, such as `speech`, `upscale`, `matte`, `ocr`, `reword` and `agents`. With `agents` off, **Ask an agent** and **Allow AI control** are not available in managed apps. Tools, templates and exports work as before.

The app checks the policy every 30 seconds. The console's **Agents** view and the audit log record each connection, call and revocation, with the names of the agent and the member. [Managed AI](/info/work-ai-policy.html) has the settings.
:::

<!--i:eti-info-->
## More ways to work

::: details Siri, cutouts and text reading on a phone
- **Siri and Shortcuts:** the iPhone and iPad app answers phrases such as "Create a Chart in Lolly". Turn on **Share → Link options → Open in the installed app** to copy a `lolly://` link for a Shortcut, such as `lolly://tool/card?heading=...`.
- **Cutouts:** use **Background removal** in [Assets](/info/using.html#assets-your-library), or your phone's own subject cutout. The photo stays on the device.
- **Text from a photo:** use **Read text** in Assets, then paste the words into a card or a chart.
- **Captions:** record a voice note in the [sequence editor](/info/sequence-editor.html) or Lolly Audiogram and turn the speech into timed captions on the device.
- **A link from a chat:** tap the link and the tool opens filled in. **Compare looks** shows two colourways side by side.
:::

::: details Co-edit an open tab from your browser's assistant
In a browser that supports site tools (WebMCP), such as Chrome or Edge, open a design, a chart or a project and ask the assistant in the sidebar. Try "Duplicate slide 2 and try a shorter title". The assistant appears in **People** and each edit is one undo step. Closing the tab ends the session. [Site tools in the browser](/info/open-document-agents.html#site-tools-in-the-browser-webmcp) has the details.
:::

::: details Download models before you travel
**Settings → Preferences → Available offline** lists each optional model with its download size: **Speech voices**, **Upscaling models**, **Background removal**, **Text recognition**, **Rewriter model** and **Ask matching model**. After the download they work with no connection. **Settings → This device** shows what your device already has. [Available offline](/info/dashboard.html#available-offline) has more.
:::

::: details Let a desktop agent work in the open document
In the Lolly desktop app, choose **Connect an AI agent** in Lolly Design and turn on **Allow AI control on this device**. An agent with Lolly's local MCP server, in Cursor, VS Code or a terminal, can then read and edit the document while you watch. If you change the document while **Ask an agent** is working, your edit stays and the answer is not applied.

**Ask an agent** starts Claude Code, Codex or Gemini CLI in an empty temporary folder with no tools. The agent cannot read your files, run commands or browse. Uploaded pictures are left out.
:::

<!--i:eti-link-->
## Next

- [Working together](/info/collaborate.html): edit a design live with another person.
- [AI Agents](/info/ai-agents.html) and [MCP Server](/info/mcp.html): endpoints, tool schemas and automation.
- [Brand skills](/info/brand-skills.html): give every assistant your brand rules.
- [Agents make tools](/info/agents-make-tools.html): ask an agent for a new Lolly tool.
