# Lolly plugin for Claude

Gives Claude Code the Lolly skill and a connection to the open Lolly MCP server.

- **A skill**, `lolly`: which surface to use, the render steps, URL mode, the
  three structured tools (Chart, Design and Deck Studio), diagrams, motion,
  design systems and rebranding a deck.
- **An MCP connection** to `https://lolly.tools/api/mcp`. It needs no account
  and no token, and draws with the Lolly Demo design system.

## Install

```
/plugin marketplace add lolly-tools/claude-plugins
/plugin install lolly@lolly
```

The list of plugins is its own small repository,
[lolly-tools/claude-plugins](https://github.com/lolly-tools/claude-plugins), so
Claude fetches this folder and nothing else.

Then ask: "Use Lolly to make a QR code for https://example.com as an SVG."

## What the open endpoint makes

Vector, data and text formats from every SVG-native tool, and PNG. Tools laid
out in HTML, such as Design and Chart, print PDF, every other raster format and
video need a browser: use the full endpoint with an access token, or Lolly on
your own machine. [The MCP guide](https://lolly.tools/info/build/mcp.html) has
the endpoints, their limits and the settings for each.

To draw with your organisation's design system and policy, install
`lolly-work@lolly` as well and point that plugin at your Lolly Work instance.

## Where the skill comes from

`skills/lolly` here is a copy of `skills/lolly` at the top of the repository.
Edit the source, then run `node scripts/gen-agent-skill.ts`, which fills the
generated tables from the public catalog and writes this copy.
`tests/agent-skill.test.ts` fails when the copy or the release number is behind.

```bash
claude plugin validate integrations/claude/lolly --strict
claude --plugin-dir integrations/claude/lolly
```
