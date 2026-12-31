---
name: lolly-rebrand-deck
description: Swap the theme, colours and fonts in an editable PowerPoint (.pptx) deck on-device using Theme swap (rebrand-deck), or route full deck renovations to Rebrand (lolly_rebrand / lolly rebrand).
---

# Theme swap (rebrand-deck)

`rebrand-deck` is a **deprecated**, unlisted (`listed: false`) on-device `.pptx`
theme swapper. Use it only for legacy links or minimal colour/font swaps on an
existing PowerPoint deck. Some brand profiles exclude `rebrand-deck`.

Read [the Theme swap workflow](skill/workflow.md) for MCP, CLI, URL limits and
verification checks. Read [the actual input definitions](reference/inputs.json)
for defaults and field shapes.

## Choose the right deck tool

| Need | Tool |
| --- | --- |
| Full deck renovation (`.pptx`, PDF or PSD) onto the active design system | `lolly_rebrand` / `lolly rebrand` |
| Legacy surgical `.pptx` theme, colour and font swap only | `rebrand-deck` |
| Author a new editable `.pptx` deck from Markdown or JSON | `deck-studio` |

## Key rules

- Prefer `lolly_rebrand` (MCP) or `lolly rebrand` (CLI) for new work; those
  replace `rebrand-deck` and also support PDF/PSD decks and slide review.
- Pass `.pptx` bytes via `lolly_transform` (`file`) or CLI `--source=./deck.pptx`;
  do not pass `--export=` on the CLI because transform tools follow input bytes.
- Never supply a PDF or `.ppt` file: exporting to PDF flattens colours and
  typefaces into page graphics, and binary `.ppt` is rejected.
- Flat-picture slides cannot be rebranded; only theme slots, live text, shapes
  and tables change, while untouched ZIP parts stay unchanged.
- URL mode cannot carry private `.pptx` files. Use local CLI or a local MCP
  server for confidential decks.
