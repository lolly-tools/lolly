# Lolly

<img src="icon.svg" alt="Lolly's green and white lollipop" width="80"/>

**Make graphics, documents and video from simple inputs.**

Pick a tool, add your words, pictures or data, and download a finished file in your own colours and fonts. Lolly is free and open source. It runs in your browser and you need no account.

**[Meet Lolly](https://lolly.tools/info/)** · [Open the app](https://lolly.tools/) · [iPhone and iPad](https://apps.apple.com/app/id6836763603) · [Install](https://lolly.tools/info/install.html) · [Make your first file](docs/make-something.md) · [Documentation](https://lolly.tools/info/)

<img src="docs/readme/lolly-desktop-and-phone.webp" alt="Lolly on a computer with a launch poster of a rainbow lorikeet holding a lollipop open in Lolly Design, and the tools gallery on a phone in front" width="100%"/>

## How it works

1. **Pick a tool.** Each tool makes one kind of thing, such as a QR code, a chart or a video.
2. **Fill in the fields.** The picture changes as you type.
3. **Download the file.** Take an image, a PDF, a slide deck or a video.

Your work stays on your device until you choose to share. The [privacy guide](docs/privacy.md) has the details.

## What can I make?

| I need to... | Try... |
| --- | --- |
| Make a QR code | [QR Code](https://lolly.tools/t/qr-code) |
| Design a poster, a post or a deck | [Design](https://lolly.tools/t/design) |
| Turn data into a chart or diagram | [Chart](https://lolly.tools/t/chart) or [Diagrams](https://lolly.tools/t/diagram-builder) |
| Turn a recording into a video | [Audiogram](https://lolly.tools/t/audiogram) |
| Frame a screenshot | [Frame](https://lolly.tools/t/frame) |
| Make one piece in many sizes and languages | [Batch](https://lolly.tools/#/batch) |
| See where a file came from, or remove hidden data | [Verify](https://lolly.tools/#/verify) |

[See every tool](TOOLS.md), and use them on a phone too.

<img src="docs/readme/tools-on-a-phone.webp" alt="Three phones: a QR code, a bar chart and a carousel of posts being made in Lolly" width="100%"/>

## Make it yours

Add your colours, fonts and logos once, and every tool uses them. You can also turn a layout of your own into a tool that other people fill in.

[Put your brand in](docs/quickstart.md) · [Import a design](docs/design-import.md) · [Share a design with rules](docs/create-a-tool.md)

## Why we are building Lolly

> **What stays** so everything else can change.

A brand is a set of decisions: the colours, the type, the space around a logo. Make those once, keep them, and people can spend their time on what they want to say.

- **Anyone.** Everybody can make something good, on a computer, a tablet or a phone.
- **Easy.** Quality made simple, from one file to thousands.
- **Honest.** Credit for the people behind the work, a record of how a file was made, privacy and consent.

You can use Lolly [without AI](docs/without-ai.md). If you do work with an AI agent, the agent uses [the same tools](docs/mcp.md) and follows the same rules.

Read [our tenets](docs/tenets.md), or meet the [shoulders of giants](docs/shoulders-of-giants.md) that Lolly stands on.

## Run your own copy

[Download an app](https://github.com/lolly-tools/lolly/releases), [host Lolly for other people](docs/deployment.md), or build from source:

```bash
git clone --filter=blob:none https://github.com/lolly-tools/lolly.git
cd lolly
npm install --global pnpm@11.26.0
pnpm install
pnpm run dev:web
```

Then open <http://localhost:5173> in a [browser with WebGPU](docs/supported-environments.md). [INSTALL.md](INSTALL.md) has setup help.

## Go further

- **Script it:** the [command line](docs/cli.md) and [links that fill in a tool](docs/url-mode.md)
- **Work with an AI agent:** connect Claude Code with `claude mcp add --transport http lolly https://lolly.tools/api/mcp` (no account needed), or read the [MCP guide](docs/mcp.md) and [measured token benchmark](benchmarks/mcp-tokens.md)
- **Work as a team:** the [organisation guide](docs/organisation.md) and [Lolly Work](https://github.com/lolly-tools/lolly-work), the optional server
- **Build a tool:** the [authoring guide](docs/authoring-tools.md), the [architecture](docs/overview.md) and the [glossary](docs/glossary.md)

## Contributing

Lolly began at SUSE and is maintained as open source. Bug reports, documentation, tools and code are welcome: start with [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately using [SECURITY.md](SECURITY.md).

## Licence

Code is [MPL-2.0](https://github.com/lolly-tools/lolly/blob/main/LICENSE). Documentation is [CC BY-SA 4.0](https://github.com/lolly-tools/lolly/blob/main/docs/LICENSE), with attribution to [lolly.tools](https://lolly.tools). Brand packs, fonts and other third-party material [keep their own licences](THIRD-PARTY-NOTICES.md).
