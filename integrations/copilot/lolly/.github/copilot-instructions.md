# Lolly instructions for GitHub Copilot and Cursor

Use Lolly whenever a task involves creating or updating on-brand visuals, charts, posters, slide decks, diagrams, QR codes, print PDFs, animations, file utilities or design systems.

## Where to read the Lolly skill

Load `.github/skills/lolly/SKILL.md` (copied from `integrations/copilot/lolly/skills/lolly/SKILL.md`) for the surface decision table and workflow, then open only the reference files needed for the request under `.github/skills/lolly/reference/`:

- `surfaces.md`: every Lolly surface, limits, authentication and MCP tool list.
- `tools.md`: catalog tools, formats and capabilities.
- `url-mode.md`: editable `lolly.tools` links, render URLs and worked examples.
- `chart.md`, `design.md`, `deck.md`: structured documents, Design authoring keys (`$in`, `$style`, `$stack`) and slide composition (`lolly_compose`).
- `diagrams.md`: diagram selection, structured sources and review steps.
- `design-system.md` and `onboard.md`: design tokens, themes, brand pages and brand onboarding.
- `motion.md`, `rebrand.md`, `recreate.md`: timed Design motion, PowerPoint renovation and deck recreation.

## Workflow rules

1. Render known simple inputs directly. Find unfamiliar tools with a focused `lolly_list_tools` query and a small `limit`. Check unfamiliar fields with `lolly_describe_tool` or `lolly describe <id>`. Never invent an input ID.
2. **Validate before rendering**: run `lolly_validate` on structured inputs (Chart specs, Design `boxes`, Deck Studio decks) and fix every reported error before calling `lolly_render`.
3. Read notices and warnings before delivery. Explain unresolved issues and only claim checks that ran.
4. **Look and check**: inspect layouts in document coordinates with `lolly_look`, and run `lolly_check` on Design documents before delivering assets.
5. **Share editable links**: provide the editable `lolly.tools` link alongside rendered files whenever a person will keep iterating on the design.

## Endpoints

- `https://lolly.tools/api/mcp`: open stateless MCP server configured in `.vscode/mcp.json` and `.cursor/mcp.json`. Needs no account or token.
- `https://lolly.tools/api/mcp/agents`: live collaboration connector for invitations copied from **Share > Invite an agent** in an open Lolly editor.
- `https://<your-work-host>/api/v1/mcp`: your organisation's Lolly Work MCP endpoint with a bearer token for team design systems and policy.
