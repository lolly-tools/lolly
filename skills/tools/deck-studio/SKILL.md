---
name: lolly-deck-studio
description: Build native, editable PowerPoint (.pptx), PDF, PNG and HTML slide decks from Markdown or a JSON spec using Markdown Slides (deck-studio).
---

# Markdown Slides (deck-studio)

Use `deck-studio` when you want deterministic, on-brand slide decks exported as
native editable PowerPoint (`.pptx`), PDF, PNG, JPEG, WebP, or HTML without
hand-authoring PPTX XML or slide HTML.

Read [the slide workflow](skill/workflow.md) for Markdown/JSON deck syntax,
MCP/CLI/URL examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Choose the right document tool

| Need | Tool |
| --- | --- |
| Editable presentation deck (`pptx`, `pdf`, `png`, `html`) | `deck-studio` |
| Multi-page branded PDF/DOCX/Markdown report or runbook | `doc-studio` |
| One-page summary memo (`pdf`, `png`, `svg`, `html`) | `brief` |
| Full design-system slide master with custom layers | `design` |

## Key rules

- Pass slides in `spec` as **Markdown** (`---` or headings split slides; pipe
  tables and `![](url)` images render natively) or as **JSON** (`{ "slides": [...] }`).
- Pick `size`: `wide` (16:9 default), `classic` (4:3), `square`, or `story`.
- Set `brandLogo: true` to use the active design system's declared logo; read
  `lolly://design-system/skills` before naming brand colours or rules.
- Leave `footerText` concise so it never crowds `pageNumbers`.
- Always check `warnings` and inspect slide 1, the densest slide and the final
  slide for overflow or clipping before delivery.
