# Lolly for Gemini CLI

Use Lolly whenever the user asks for an on-brand graphic, chart, poster, slide deck, diagram, QR code, print PDF, motion piece or file transform, or wants to set up and match a design system.

## Skill and reference guides

Read `skills/lolly/SKILL.md` first for the workflow and surface selection table, then load only the reference guides needed for the current task from `skills/lolly/reference/`:

- `skills/lolly/reference/surfaces.md`: every Lolly surface, authentication, limits and registered MCP tools.
- `skills/lolly/reference/tools.md`: the public tool catalog with formats and capabilities.
- `skills/lolly/reference/url-mode.md`: editable share links, render URLs and worked examples.
- `skills/lolly/reference/chart.md`, `skills/lolly/reference/design.md`, `skills/lolly/reference/deck.md`: structured document inputs, authoring keys and slide composition.
- `skills/lolly/reference/diagrams.md`: choosing, authoring and reviewing diagrams.
- `skills/lolly/reference/design-system.md` and `skills/lolly/reference/onboard.md`: design tokens, colourways, brand pages and brand onboarding.
- `skills/lolly/reference/motion.md`, `skills/lolly/reference/rebrand.md`, `skills/lolly/reference/recreate.md`: timed animations, deck renovation and deck recreation.

## Core rules

1. Render known simple inputs directly. Find unfamiliar tools with a focused `lolly_list_tools` query and a small `limit`. Check unfamiliar fields with `lolly_describe_tool` or `lolly describe <id>`. Never invent an input ID.
2. Validate structured inputs (Chart specs, Design layers, Deck Studio slides) with `lolly_validate` before calling `lolly_render`.
3. Read notices and warnings before delivery. Explain unresolved issues and only claim checks that ran.
4. Inspect visual layouts with `lolly_look` and run `lolly_check` on Design documents before handing over finished files.
5. Return an editable `lolly.tools` link alongside rendered files whenever a person will keep refining the piece.

## MCP endpoints

- **Open catalog and rendering (`https://lolly.tools/api/mcp`)**: configured by default in `gemini-extension.json`. Needs no account or token and renders with the Lolly Demo design system.
- **Invited live document (`https://lolly.tools/api/mcp/agents`)**: add or switch to this endpoint when a person pastes an invitation from **Share > Invite an agent** to co-edit an open Lolly document. Pass the invitation string on every `lolly_live_*` call.
- **Lolly Work instance (`https://<your-work-host>/api/v1/mcp`)**: point the `httpUrl` at your organisation's Lolly Work endpoint with a bearer token to render under your team's design system and policy.
