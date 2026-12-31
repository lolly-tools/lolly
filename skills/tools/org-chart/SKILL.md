---
name: lolly-org-chart
description: Legacy open-canvas flowchart and org-chart tool (deprecated and replaced by design). Use only when editing existing org-chart documents or bx links.
---

# Flow Chart (org-chart)

`org-chart` is **deprecated and unlisted** (`listed: false`, replaced by
`design`). Do not choose it for new work unless a user specifically asks to
revise an existing `org-chart` document or `?bx=` link.

Read [the org-chart workflow](skill/workflow.md) for the flat `boxes` schema,
connector routing fields, and export caveats. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| New org chart, process diagram, mind map, timeline, or Mermaid/DOT/ASCII/CSV import | `diagram-builder` |
| New free-form canvas with cards, icons, logos, slides, or custom layouts | `design` |
| Existing `org-chart` document or `?bx=` share link that must be edited in place | `org-chart` |

## Key rules

- Both cards and connectors live inside one flat `boxes` array (`urlKey: "bx"`).
- Connectors are `kind: "path"` rows carrying `bindStart` and `bindEnd` card
  IDs, plus machine-encoded `path` geometry written by the canvas editor.
- Always treat `path`, `bindStart`, and `bindEnd` as exact ID/geometry links:
  never drop or rename a card `id` referenced by a bound connector.
- `font` picks the active design system's sans or mono role (see
  `reference/inputs.json` for the legacy stored option values).
- Shadows (`box`, `text`, `content`) and `blend` modes are raster-faithful and
  flatten in SVG/PDF vector exports.
- Prefer MCP JSON or CLI `--inputs=` files over URLs for multi-card charts.
