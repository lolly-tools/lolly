---
name: lolly-multi-page-pdf
description: Build structured multi-page booklets with a cover page, two-column content blocks and back page using Booklet (multi-page-pdf).
---

# Booklet (multi-page-pdf)

Use `multi-page-pdf` ("Booklet") when you want a **structured booklet** with a
branded cover, automatic two-column flowing blocks (`content`), and a company
back page. For direct **Markdown input**, code blocks, callouts, task lists, or
DOCX/HTML/ODT export, use `doc-studio` instead.

Read [the booklet workflow](skill/workflow.md) for CLI flag collisions, MCP
examples and asset sizing guidance. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- On the CLI, **always prefix colliding flags**: `--input.theme=`,
  `--input.width=`, and `--input.height=`. Bare `--theme=` selects a design
  system colourway instead of the tool's paper theme.
- Set `brandLogo: true` to resolve the active design system's logo automatically.
- Pick `theme` (`system`, `light`, `dark`, `sanctuary`, `editorial`, `swiss`,
  `technical`) and `pageSize` (`a4`, `letter`, `a5`).
- Read `lolly://assets` before supplying `coverImage`, `coverLogo`, or `backImage`;
  never invent asset IDs.
