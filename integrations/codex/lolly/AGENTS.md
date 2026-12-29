# Lolly for OpenAI Codex CLI

Use Lolly to create on-brand graphics, charts, posters, slide decks, diagrams, QR codes, print PDFs, motion pieces and file transforms, or to inspect and onboard a design system.

## Skill and reference files

Read `skills/lolly/SKILL.md` (or `~/.codex/skills/lolly/SKILL.md` once installed) for the end-to-end workflow, then load only the task-specific reference files from `skills/lolly/reference/`:

- `skills/lolly/reference/surfaces.md`: choosing between local CLI, hosted MCP, URL mode and Lolly Work.
- `skills/lolly/reference/tools.md`: catalog tools, output formats and required capabilities.
- `skills/lolly/reference/url-mode.md`: share links, compact parameters and ten worked URLs.
- `skills/lolly/reference/chart.md`, `skills/lolly/reference/design.md`, `skills/lolly/reference/deck.md`: structured documents, Design authoring keys and `lolly compose`.
- `skills/lolly/reference/diagrams.md`: diagram selection tables, inputs and review steps.
- `skills/lolly/reference/design-system.md` and `skills/lolly/reference/onboard.md`: DTCG tokens, themes, brand pages and brand onboarding.
- `skills/lolly/reference/motion.md`, `skills/lolly/reference/rebrand.md`, `skills/lolly/reference/recreate.md`: motion authoring, deck renovation and deck recreation.

## Local `lolly` CLI vs hosted MCP

- **When `lolly` is installed locally on the machine**: prefer the local CLI for direct disk output and every browser-tier format (Design, Chart, PPTX, print PDF and video):
  - `lolly list` and `lolly describe <tool-id>` to inspect declared inputs and formats.
  - `lolly validate <tool-id> ...` before rendering structured documents.
  - `lolly run <tool-id> --<input>=<value> --output=<path>` (or `--share` for an editable link).
  - `lolly look` and `lolly check` to inspect coordinates and verify brand, structure and layout rules.
- **Over MCP (`https://lolly.tools/api/mcp`)**: use `lolly_list_tools`, `lolly_describe_tool`, `lolly_validate`, `lolly_render`, `lolly_build_url`, `lolly_look` and `lolly_check` with no local install and no account.
- **Invited live co-editing (`https://lolly.tools/api/mcp/agents`)**: when the user supplies an invitation from **Share > Invite an agent**, enable `mcp_servers.lolly_agents` and pass that invitation string on every `lolly_live_*` call.

## Non-negotiable rules

1. Render known simple inputs directly. Find unfamiliar tools with a focused `lolly_list_tools` query and a small `limit`. Check unfamiliar fields with `lolly_describe_tool` or `lolly describe <id>`. Never invent an input ID.
2. Always validate Chart, Design and Deck Studio documents before rendering bytes.
3. Read notices and warnings before delivery. Explain unresolved issues and only claim checks that ran.
4. Hand back an editable `lolly.tools` link alongside files when a person will keep editing the result.
