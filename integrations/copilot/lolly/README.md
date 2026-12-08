# Lolly pack for GitHub Copilot, VS Code and Cursor

Drop-in MCP configurations, workspace instructions and the Lolly Agent Skill for VS Code Copilot Agent Mode, GitHub.com Copilot Coding Agent and Cursor.

## Quick install into a workspace

Run these commands from your target repository (pointing `LOLLY_PACK` at `integrations/copilot/lolly` from a Lolly checkout):

```bash
LOLLY_PACK=/path/to/lolly/integrations/copilot/lolly

# 1. Install the Agent Skill so VS Code Copilot and GitHub Copilot discover .github/skills/lolly/SKILL.md
mkdir -p .github/skills
cp -R "$LOLLY_PACK/skills/lolly" .github/skills/lolly

# 2. Copy or merge workspace instructions
cp "$LOLLY_PACK/.github/copilot-instructions.md" .github/copilot-instructions.md

# 3. Enable the Lolly MCP server in VS Code (.vscode/mcp.json) or Cursor (.cursor/mcp.json)
mkdir -p .vscode .cursor
cp "$LOLLY_PACK/.vscode/mcp.json" .vscode/mcp.json
cp "$LOLLY_PACK/.cursor/mcp.json" .cursor/mcp.json
```

## Setup by editor and agent

- **VS Code Copilot Agent Mode**: reads `.vscode/mcp.json` (`servers.lolly` over HTTP at `https://lolly.tools/api/mcp`), `.github/copilot-instructions.md`, and `.github/skills/lolly/SKILL.md` (with Agent Skills enabled in VS Code). You can also add the server entry to your user-level VS Code `mcp.json` to make Lolly available in every workspace.
- **GitHub.com Copilot Coding Agent**: in your GitHub repository settings under **Copilot > Coding agent > MCP configuration**, add the `lolly` HTTP server pointing at `https://lolly.tools/api/mcp`. Commit `.github/copilot-instructions.md` and `.github/skills/lolly/` so the coding agent follows the Lolly workflow automatically.
- **Cursor**: reads `.cursor/mcp.json` (`mcpServers.lolly` at `https://lolly.tools/api/mcp`) and `.github/skills/lolly/` (or add `.github/copilot-instructions.md` / `.cursor/rules` in Cursor settings). You can also copy the `mcpServers.lolly` block into `~/.cursor/mcp.json` for global access.

Then prompt your agent:

```text
Use Lolly to create an SVG QR code for https://example.com and include the editable lolly.tools link.
```

## Live document invitations and Lolly Work

- **Invited live co-editing**: to collaborate inside a document someone has open in Lolly, add a second server entry (`lolly_agents`) pointing at `https://lolly.tools/api/mcp/agents`, then paste the invitation copied from **Share > Invite an agent**.
- **Team design systems (Lolly Work)**: replace `https://lolly.tools/api/mcp` with `https://<your-work-host>/api/v1/mcp` and configure an `Authorization: Bearer ...` input header in `.vscode/mcp.json` or `.cursor/mcp.json`. See the [MCP guide](https://lolly.tools/info/build/mcp.html).

## Keeping the skill current

`skills/lolly/` in this directory is mirrored from `skills/lolly/` at the repository root, and `version` in `manifest.json` tracks `services/mcp/package.json`. Regenerate all mirrors after editing the root skill or release version:

```bash
node scripts/gen-agent-skill.ts
```

`tests/agent-skill.test.ts` and `services/mcp/test/agent-listings.test.ts` enforce that the mirror, endpoints and version stay in sync.
