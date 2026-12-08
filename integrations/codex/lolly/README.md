# Lolly integration for OpenAI Codex CLI

Installs the Lolly skill into Codex CLI's `~/.codex/skills/` discovery folder and connects Codex CLI to Lolly over MCP (complementing the ChatGPT portal plugin package in `integrations/chatgpt/`).

## 1. Install the Lolly skill

Copy the mirrored skill directory into `~/.codex/skills/lolly`:

```bash
mkdir -p ~/.codex/skills
cp -R integrations/codex/lolly/skills/lolly ~/.codex/skills/lolly
```

You can also copy `integrations/codex/lolly/AGENTS.md` into a project workspace (or merge its section into `~/.codex/AGENTS.md`) so Codex always knows both the MCP tools and local `lolly` CLI commands.

## 2. Add the MCP server to `~/.codex/config.toml`

Append the snippet from `integrations/codex/lolly/codex-config.toml` to `~/.codex/config.toml`:

```toml
[mcp_servers.lolly]
url = "https://lolly.tools/api/mcp"

# Optional: co-edit an open Lolly document when given a Share invitation
# [mcp_servers.lolly_agents]
# url = "https://lolly.tools/api/mcp/agents"
```

Then ask Codex:

```text
Use Lolly to build an SVG QR code for https://example.com and share the editable lolly.tools link.
```

## Local CLI vs hosted MCP

- **Hosted open MCP (`https://lolly.tools/api/mcp`)**: needs no account, token or local installation. Renders SVG-native tools to vector, data, text and PNG formats using the Lolly Demo design system.
- **Local `lolly` CLI**: when `lolly` is installed on your machine, Codex can render directly to local files in every format, including HTML-laid-out tools (Design and Chart), PowerPoint (`.pptx`), print PDFs and video, using any local design system or content profile.
- **Invited live documents (`https://lolly.tools/api/mcp/agents`)**: accepts per-document invitations copied from **Share > Invite an agent** in any public HTTPS Lolly editor.
- **Lolly Work (`https://<your-work-host>/api/v1/mcp`)**: point `mcp_servers.lolly` at your team's Lolly Work server with bearer authentication to enforce your organisation's design system and policy. See the [MCP guide](https://lolly.tools/info/build/mcp.html).

## Keeping the skill current

`skills/lolly/` here is mirrored from `skills/lolly/` at the repository root, and `version` in `plugin.json` is synced from `services/mcp/package.json`. Run:

```bash
node scripts/gen-agent-skill.ts
```

`tests/agent-skill.test.ts` and `services/mcp/test/agent-listings.test.ts` verify that the skill mirror, endpoints and release version never drift.
