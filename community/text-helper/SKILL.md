---
name: lolly-text-helper
description: Transform, inspect, format, decode, diff, validate and generate text or developer data on-device using Text (text-helper).
---

# Text (text-helper)

`text-helper` is an on-device text workbench (`privacy: "on-device"`,
`requires: ["textTools"]`, `exportFile: true`) covering 47 operations across
Edit, Inspect, Convert and Generate, plus `identity`. Its web UI adds a
character/emoji browser, syntax highlighting and searchable log inspection.

Read [the Text workflow](skill/workflow.md) for exact operation IDs, JSON
`settings` syntax, MCP/CLI limits and verification checks. Read
[the actual input definitions](reference/inputs.json) for all fields and
defaults.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Transform, inspect, validate, decode, diff or convert text, logs, code, JSON/YAML/TOML/XML, Helm or JWT | `text-helper` |
| Write and edit plain text or Markdown documents in a simpler focused view | `write` |
| Permanently black out sensitive regions in images, SVG or PDF | `redact` |

## Key rules

- **All input text is capped at `4` MiB UTF-8.** Binary files and non-UTF-8
  encodings are refused. Highlighting covers the first `80,000` characters.
- **`source` is JSON metadata, NOT a file input:** pass text in `body` and
  per-operation options as a JSON string in `settings` (default `"{}"`). Invalid
  JSON throws in `hooks.js`.
- **Canvas-only web layout:** `urlSync: false` and `sidebar: false`. Share URLs
  do not persist `body` or workspace state.
- **No automatic security guarantees:** `jwt` decodes header/payload **without**
  verifying signatures or claims; `helm` is static only; `schema` uses Ajv
  draft-07 without remote refs or format validation; `emoji-cipher` is a novelty
  cipher, not encryption.
- **De-identify (`operation: "redact"`) keeps original values:** `details.aliases`
  maps `[PRIVATE_n]` back to the original private strings, so handle the alias
  map carefully.
