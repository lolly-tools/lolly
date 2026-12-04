# Build a tool

A Lolly tool is a small folder of data: `tool.json` lists what people can change and `template.html` draws the result. Add a `hooks.js` file only when the picture needs a calculation the template cannot do.

From that folder Lolly builds the sidebar, draws the canvas and offers the export formats you allow. The same folder runs unchanged in the web app, the desktop apps and the command line, because each reads the folder through one engine.

![tool.json, template.html and the optional hooks.js feed one engine, which builds the sidebar controls, draws the live canvas and writes the exported files.](/info/diagrams/concepts/tool-lifecycle.svg)

You do not need code to make a tool. [Share with rules](/info/create-a-tool.html) turns a finished Lolly Design document into a tool when you choose the parts people may edit. The result is an ordinary tool folder, compiled for you and run by the strict sideload runtime ([Design tool contract](/info/design-tool-contract.html)).

This guide is for writing the folder yourself.

**What you'll do**, in four steps:

::: steps
- <!--i:eti-file-plus--> **[Write two files](#your-first-tool)** `tool.json` lists the inputs and `template.html` draws them.
- <!--i:eti-folder-plus--> **[Add what the tool needs](#what-each-file-does)** Styles, hooks, data templates, an icon and translations, each optional.
- <!--i:eti-palette--> **[Use the design system's colours](#draw-in-the-design-system-s-colours)** Seven CSS variables, each with a fallback.
- <!--i:eti-search--> **[Find the guide for each part](#find-the-part-you-need)** One page per part, each with a reference tool to read.
:::

<!--i:eti-file-plus-->
## Your first tool

A working tool needs two files. This one makes a social card with a heading and a background colour.

::: cols
## tool.json

```json
{
  "id": "hello-card",
  "name": "Hello card",
  "version": "1.0.0",
  "engineVersion": "^1.0.0",
  "status": "community",
  "render": {
    "width": 1200, "height": 630,
    "formats": ["svg", "png", "pdf"]
  },
  "inputs": [
    { "id": "heading", "type": "text",
      "label": "Heading", "default": "Hello" },
    { "id": "background", "type": "color",
      "label": "Background", "default": "#2a1a5e" }
  ]
}
```

`isolate: true` is written from evidence, never by hand ([Tool hooks](/info/tool-hooks.html)). The evidence that the CLI, the terminal app and the MCP server may draw an `<svg>`-based tool's PNG with no browser lives beside the manifest in `browser-free.json`: `node scripts/tool-browser-free.ts --verify --write` writes it from cases measured against the browser, and only a record whose verdict is `resvg` and whose tool version and files still match admits the tool. Apps never read the file, so it costs no `engineVersion`.

## template.html

```html
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 1200 630"
     width="1200" height="630">
  <rect width="1200" height="630"
        fill="{{background}}"/>
  <text x="600" y="350"
        text-anchor="middle"
        font-size="96" font-weight="700"
        font-family="sans-serif"
        fill="#ffffff">{{heading}}</text>
</svg>
```
:::

Each declared input becomes a control in the sidebar, a URL parameter and a CLI flag, all with the same `id`. The template prints the current values into `{{heading}}` and `{{background}}`, escaped. The seven top-level fields in `tool.json` are the ones the schema requires; [Tool manifests](/info/tool-manifest.html) covers the rest.

::: figure authoring-tools-first-tool
The hello card rendered with `--heading="Hello, Lolly"`: one rectangle in the background colour and one line of text.
:::

Try the folder in one of two ways:

::: timeline
- <!--i:download--> **On any Lolly, with no clone.** Zip the folder and drop the zip on [lolly.tools](https://lolly.tools) or another Lolly. Choose **Install this tool** and accept the trust prompt; the tool opens on that device. Drop an edited zip again to replace your copy. [Try it without the monorepo](/info/tool-publishing.html#try-it-without-the-monorepo) has the details.
- <!--i:code--> **In a clone, from the terminal.** Put the folder at `community/hello-card/` and run `pnpm run cli hello-card --heading="Hello, Lolly" --output=hello.svg`. Run `pnpm run cli hello-card` alone to list its inputs.
:::

::: note An HTML template needs the browser tier on the command line
The template's root is an `<svg>`, so the command line writes its SVG with no browser, and its PNG too once a measured `browser-free.json` admits the tool. An HTML template renders the same way in the web and desktop apps, but needs the CLI's browser tier on the command line ([Render with the CLI](/info/cli-rendering.html)).
:::

<!--i:eti-folder-plus-->
## What each file does

Only `tool.json` and `template.html` are required. Add the others when the tool needs them.

| File | What it does | Guide |
| --- | --- | --- |
| `tool.json` | Identity, inputs, export formats and gallery details. The gallery's About card reads it back to people. | [Tool manifests](/info/tool-manifest.html), [Tool inputs](/info/tool-inputs.html) |
| `template.html` | Handlebars markup for the canvas and every export. | [Templates and rendering](/info/tool-rendering.html) |
| `styles.css` | Styles scoped to the tool canvas (`#tool-canvas`). | [Templates and rendering](/info/tool-rendering.html#styles-styles-css) |
| `hooks.js` | Computed values, live camera or audio, file transforms and allowed network access. | [Tool hooks and host capabilities](/info/tool-hooks.html) |
| `template.<ext>` | Sibling templates for text and data formats such as `.ics`, `.csv` and `.vtt`. | [Data formats](/info/tool-rendering.html#data-formats-json-csv-ics-vcf) |
| `presentation.js` | The playback runtime for a portable HTML export (`render.portable`). | [Animated HTML](/info/tool-rendering.html#animated-html) |
| `icon.svg` | The gallery icon, drawn in `currentColor` so the app can colour the icon to match its theme. Recommended. | |
| `card.svg`, `card.html`, `card.png` or `card.webm` | A gallery card of your own. Without one, the gallery shows a preview of the tool's output, rendered by `pnpm run previews`. | |
| `templates/` | Curated starting points. | [Tool templates](/info/tool-starters.html) |
| `i18n/<lang>.json` | Translated labels, help and options. | [Publish and localize a tool](/info/tool-publishing.html#localizing-a-tool) |
| `SKILL.md`, `skill.json`, `skill/` | Guidance for agents that use the tool. | [Tool skills](/info/tool-skills.html) |
| `intents.json` | The purposes the tool serves. Without this file the tool is not offered for an intent. | [Tool manifests](/info/tool-manifest.html#what-a-tool-is-for-intents-json) |
| `rules.json` | Tool rule tables (kinds, shape classes, holds and overflow rules) compiled into `hooks.js` by `node scripts/compile-tool-rules.ts`. | [Kinds and rule tables](#kinds-and-rule-tables) |
| `browser-free.json` | The measured evidence that the command line may draw the tool's PNG with no browser. Written by `scripts/tool-browser-free.ts`, never by hand. | [Render with the CLI](/info/cli-rendering.html) |
| `lib/` | Vendored scripts and data the tool loads. | |
| `assets/` | Tool-local images and fonts. | [Assets and file utilities](/info/tool-files.html) |

<!--i:eti-palette-->
## Draw in the design system's colours

A tool written for any design system takes its colours from seven CSS variables on the canvas, each with a fallback for a design system that leaves one out: `var(--brand-primary, #2a1a5e)` for the lead colour, then `--brand-on-primary`, `--brand-secondary`, `--brand-surface`, `--brand-text`, `--brand-muted` and `--brand-edge`. Lolly fills them from the design system the person has open, in the piece's look and colourway, in the web app, the desktop apps and the command line.

Some design systems use their own words for their colours, such as a textile brand's Main, Accent, Supporting and Tertiary. These are [colour roles](/info/brand-studio.html#colour-roles-what-the-colours-are-called), and a tool needs no change for them. The design system says which role Lolly reads as each slot, so `--brand-primary` holds whichever role is read as the lead colour. A role that fills no slot is read by name only: no tool draws that role unless a person chooses it in a colour field. A pick stays linked to the role, and the template and hooks receive the role's colour for the piece's look and colourway, never the link.

[Templates and rendering](/info/tool-rendering.html#design-system-colours-in-templates-and-styles) lists every variable, including each role's own `--brand-<id>`, and which token paints each one.

<!--i:eti-layers-->
## Kinds and rule tables

A tool can cover a family of related jobs by declaring a `kind` select input first in `tool.json`, keeping the default kind identical to what existing links draw. Each kind states what it shows (`showIf`), what physical or screen measures it holds, how it reflows across shape classes (`tall`, `square`, `wide`, `banner`), and when it refuses rather than clipping.

Every tool with a `kind` select must declare `"followsCanvasSize": true` under `render` (which requires `"engineVersion": "^1.293.0"` or newer) so the hook lays out from `ctx.canvasSize` at 96 CSS pixels per inch.

Rule tables live in three places:

1. **Shared tables** in `community/_shared/rules/` (`reading-distance.json`, `sign-sizes.json`, `shape-classes.json`, `sign-classes.json`).
2. **The tool's own table** in `community/<id>/rules.json`, compiled into a `// === lolly:rules ===` region inside `hooks.js` by `node scripts/compile-tool-rules.ts` and checked for drift by `validate:catalog`.
3. **The organisation's table** in the design system as an approved `tool-table` brand rule (`parameters: { table, rows }`), read by hooks through the optional `host.tokens?.rules?.({ kind: 'tool-table', toolId, mode })` method. Draft rules are never returned to hooks.

Content that cannot fit inside the chosen trim or below the reading-distance floor always refuses and blocks export. A broken companion rule shows an input notice by default and blocks export only when an organisation marks the rule required and approved.

<!--i:eti-search-->
## Find the part you need

Each guide below has a public reference tool in `community/` that you can open in Lolly and read in the repository.

| When you want to | Guide | Reference tools |
| --- | --- | --- |
| Declare identity, export formats, examples and a walkthrough | [Tool manifests](/info/tool-manifest.html) | `chart`, `qr-code`, `certificate` |
| Choose input types, show inputs conditionally, prefill from the profile | [Tool inputs](/info/tool-inputs.html) | `qr-code`, `color-palette`, `stationery` |
| Repeat rows, edit on the canvas or frame an image | [Structured inputs and canvas controls](/info/tool-structured-inputs.html) | `meeting-planner`, `deck-studio`, `diagram-builder`, `org-chart`, `frame` |
| Accept a library asset or the person's own file | [Assets and file utilities](/info/tool-files.html) | `strip-data`, `filter` |
| Write the template, the styles and data formats | [Templates and rendering](/info/tool-rendering.html) | `wordmark`, `meeting-planner`, `snippet` |
| Ship starting points | [Tool templates](/info/tool-starters.html) | `design`, `qr-code` |
| Add logic, live media, recording or network access | [Tool hooks and host capabilities](/info/tool-hooks.html) | `qr-code`, `filter`, `voice-recorder`, `record` |
| Embed one tool in another, pick the design system's logo or adjust a community tool for a brand | [Composition and brand overlays](/info/tool-composition.html) | `link-card`, `certificate` |
| Test, share, publish and translate | [Publish and localize a tool](/info/tool-publishing.html) | `qr-code` |
| Help agents use the tool | [Tool skills](/info/tool-skills.html) | `design`, `diagram-builder` |

<!--i:eti-sparkles-->
## Build with an agent

An AI agent can write the folder. Give the agent the intended output, a few sample input values, the design system and any source artwork. Ask it to build ordinary tool data against the manifest and host contracts, then to validate and render the result with the CLI. Review its work against the guides above. [AI agents](/info/ai-agents.html) covers connecting an agent to Lolly, and [Tool skills](/info/tool-skills.html) covers the guidance a tool gives the agents that use the tool.
