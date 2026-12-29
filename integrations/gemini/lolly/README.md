# Lolly extension for Gemini CLI

Gives Google Gemini CLI the Lolly agent skill and a connection to the open Lolly MCP server.

- **Context and skill** (`GEMINI.md` and `skills/lolly/`): which surface to pick, the validate-and-render loop, URL mode, structured documents (Chart, Design and Deck Studio), diagrams, motion, design systems and deck workflows.
- **An MCP connection** to `https://lolly.tools/api/mcp`: needs no account and no token, and draws with the Lolly Demo design system.

## Install

Install from GitHub or link a local checkout of this repository:

```bash
# Link directly from a local clone of lolly
gemini extensions link integrations/gemini/lolly

# Or install from the repository path
gemini extensions install https://github.com/lolly-tools/lolly --path integrations/gemini/lolly
```

Then ask Gemini CLI:

```text
Use Lolly to make a QR code for https://example.com as an SVG and give me the editable link.
```

## Using Lolly in the Gemini web app (`gemini.google.com`)

You can also connect Lolly to Gemini in a browser without installing Gemini CLI. Open [gemini.google.com/customize/connectors](https://gemini.google.com/customize/connectors) (or **Settings > Connected Apps > + Custom**), enter `https://lolly.tools/api/mcp` with no authentication, then mention `@Lolly` in chat. If your Google account blocks custom MCP connectors, create a **Gemini Gem** using the paste-ready prompt in the [Gemini web app section of the MCP guide](https://lolly.tools/info/build/mcp.html#gemini-web-app).

## Open endpoint, live invitations and Lolly Work

The default `httpUrl` (`https://lolly.tools/api/mcp`) renders vector, data, text and PNG outputs from SVG-native tools with no sign-in. HTML-layout tools such as Design and Chart, print PDFs and video need either a browser-backed server or the local `lolly` CLI.

- **Co-editing an open document**: when someone shares an invitation from **Share > Invite an agent**, add a second MCP server pointing at `https://lolly.tools/api/mcp/agents`. Every `lolly_live_*` call takes that invitation and acts only within the invited document.
- **Team design systems**: to render with your organisation's design system and policy, point `httpUrl` at your Lolly Work endpoint (`https://<your-work-host>/api/v1/mcp`) with a service bearer token. See the [MCP guide](https://lolly.tools/info/build/mcp.html) for endpoint limits and authentication details.

## Keeping the skill current

`skills/lolly/` in this folder is mirrored from `skills/lolly/` at the repository root, and `version` in `gemini-extension.json` tracks `services/mcp/package.json`. After editing the root skill or bumping the release version, run:

```bash
node scripts/gen-agent-skill.ts
```

`tests/agent-skill.test.ts` and `services/mcp/test/agent-listings.test.ts` fail in CI if the mirror or the version number drifts.
