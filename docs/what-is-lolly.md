# What is Lolly?

**Lolly saves time, attention and tokens.**

AI can make a poster, a chart or a deck. Lolly keeps what works as a tool: change a field and get the next one, on your device, with no model in the loop.

- **Time:** the layout is already done, so you change a field and export.
- **Attention:** the design system's rules are in the tool, so there is less to check on every file.
- **Tokens:** an edit is a setting, not another round of inference.

Hand the tool to a colleague, switch the look and make one file or ten thousand, online or off.

Pick a tool in [the app](/), or ask your AI agent for a design you can reopen and change, as a link or a `.lolly` file. [Collaborating with agents](/info/collaborating-with-agents.html) shows how.

::: note Scope and runtime
- **Runs on your device:** use Lolly in a browser at [lolly.tools](/), as an [installed desktop or mobile app](/info/install.html), on the [command line](/info/cli.html) or through the [MCP server](/info/mcp.html), with no account required.
- **Offline ready:** once the tools and fonts you need are saved under [Available offline](/#/settings?focus=offline-section), core creation and export run with no network connection.
- **Optional team services:** add **Lolly Work**, an open-source server your organisation hosts, only when a team needs sign-in, shared workspaces, approvals, server renders or connected DAM libraries.
:::

![A design system, a tool and your input go in; a finished file comes out](/info/diagrams/concepts/tool-to-file.svg)

<!--i:eti-images-->
## What you can make, remix and automate

Each of these was made by filling in a tool's fields or by passing the same inputs in a link.

::: cols
## A city map

![Amsterdam's canal rings and road network as clean vector streets, from a dropdown and two colour fields](/info/shots/ov2-street-map-poster.svg)

## A chart

![A bar chart of monthly signups by channel in the design system's colours, whose every value arrived in the link](/info/shots/vt-d3-url-chart.svg)
:::

Every category works both interactively in the app and programmatically through links, the CLI or MCP:

| Area | Hands-on crafting | Automated and batch runs |
|---|---|---|
| Visuals and print | Posters, social cards, badges, QR codes, certificates, diagrams, city maps and print-ready PDFs | Generate variants from CSV rows, shareable URLs, CLI flags or MCP tool calls |
| Documents and decks | Multi-slide decks, structured documents, charts and imported Figma, Penpot, SVG or PowerPoint designs | Update data, apply a design system and export consistent PPTX, PDF or image sets |
| Audio and video | Audiograms, motion graphics, screen recordings, voiceovers and generated background music | Render captions, timed animations and social clips from scripts or repeatable presets |
| Trust and cleanup | Inspect Content Credentials in [Lolly Verify](/#/verify), strip hidden metadata and convert formats on-device | Clean personal details, convert formats and check house rules or provenance in pipelines |

The gallery holds many more tools and utilities. [Make your first file](/info/make-something.html) walks you through a QR code.

![Every tool in the library as a card, grouped by category, so you pick one and start](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%2C.brand-tips%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&cropSelector=.tool-masonry&rasterDpi=96&walker=1&format=svg&dark=1&filename=aud-gallery-landscape)

<!--i:eti-palette-->
## Where the look comes from

Colours, fonts and logos come from a **design system**, set once. lolly.tools starts in **Lolly Demo**, Lolly's own sample design system, so everything is green at first. [Meet Lolly Demo](/info/lolly-demo.html) shows what it contains. Make your own in **Lolly Design System Setup** (`#/start`). [Start](/info/quickstart.html) walks you through the choices.

The rules live in the tool, so the tenth file matches the first, and so does a colleague's file from the same tool.

<!--i:eti-monitor-->
## Where it runs

Lolly makes the file on your device. You need no account. Once the tools and fonts you use are saved under [Available offline](/#/settings?focus=offline-section), Lolly works with no network. Apart from fetching its own tool list, Lolly connects only when you use a feature that needs the network, such as sending a file to Google Drive or turning on Sync. [Privacy](/info/privacy.html) lists every such feature.

Use Lolly in a browser at [lolly.tools](/) or [install the app](/info/install.html) on your computer or phone. Both are the same app.

<!--i:eti-lock-->
## Your content stays yours

You decide how your content is made, stored and moved, and which systems it touches. Lolly calls this **content sovereignty**, and [What is content sovereignty?](/info/content-sovereignty.html) explains the idea and its practical limits.

<!--i:eti-users-->
## When a team needs more

An organisation can add **Lolly Work**, an open-source server it runs itself, for sign-in, shared projects, approvals and server jobs. [Use Lolly at your organisation](/info/organisation.html) explains what changes for you. Everyday use never needs Lolly Work.

Your existing digital asset management system can stay the source of record for approved assets. Lolly Work connects a selected part of that library to Lolly tools, with access rules and supported source constraints. [Use Lolly with your existing DAM](/info/use-with-dam.html) explains how the two work together.

<!--i:eti-map-pin-->
## Find your way

::: cards
- <!--i:eti-palette--> **[Creators](/info/creators.html)** Making, animating, recording, importing designs, sharing and exporting on your device.
- <!--i:eti-code--> **[Automation and agent builders](/info/builders.html)** The command line, shareable links, [AI agents](/info/ai-agents.html), MCP and authoring your own tools.
- <!--i:eti-users--> **[Teams and admins](/info/operators.html)** Running Lolly for an organisation, connecting a DAM and [deploying Lolly Work](/info/operate.html).
- <!--i:eti-shield-check--> **[Trust and verification](/info/trust.html)** Privacy, creative rights, Content Credentials and checking a file yourself.
:::

New here? [Start](/info/quickstart.html) puts your own brand in and brings in work you already have, and [How Lolly works](/info/how-lolly-works.html) shows who does what.
