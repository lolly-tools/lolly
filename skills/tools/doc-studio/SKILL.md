---
name: lolly-doc-studio
description: Render branded multi-page PDF, DOCX, ODT, HTML and Markdown documents from plain Markdown or ProseMirror JSON using the active design system's fonts, colours and logo.
---

# Doc Studio

Use Doc Studio (`doc-studio`) when another skill or agent needs deterministic,
on-brand documents instead of hand-authored HTML, CSS, SVG or placeholder brand
pills. Your skill writes plain Markdown; Doc Studio applies the active design
system's typography, palette, spacing, page margins, running footer and optional
page-1 brand logo.

Read [the document workflow](skill/workflow.md) for MCP and CLI examples,
theme presets and verification checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Choose the right document tool

| Need | Tool |
| --- | --- |
| Multi-page runbook, spec, report or guide (`pdf`, `docx`, `odt`, `html`, `md`, `pptx`, `svg`) | `doc-studio` |
| One-page memo or summary sheet (`pdf`, `png`, `svg`, `html`) | `brief` |
| Slide deck from Markdown (`pptx`, `pdf`, `png`, `html`) | `deck-studio` |

## Rules for repeatable output

- Pass source text in `markdown` (CLI `--markdown=...` or MCP `inputs.markdown`).
  When `markdown` is non-empty, it replaces `content` and populates headings,
  paragraphs, inline formatting, nested lists, task lists (`- [x]` / `- [ ]`),
  fenced code blocks, blockquotes, callouts (`> [!NOTE]`, `> [!WARNING]`,
  `> [!CAUTION]`, `> [!TIP]`, `> [!IMPORTANT]`), horizontal rules, pipe tables,
  image placeholders (`![Label](placeholder:16x9)` or `![Label]()`), explicit
  page breaks (`<!-- pagebreak -->`) and safe links or images.
- Choose `pageLayout` (`standard`, `header-band`, `hero-split`, `cover-page`)
  with optional `headerKicker`, `heroSubtitle`, `docMeta`, `runningHeader`,
  `heroImage`, `heroImageFit`, `heroCaption`, `coverBackdrop` (decorative brand
  pattern strip) and `showPlaceholders` (dashed wireframe slots when artwork is
  not supplied yet).
- Choose `bulletStyle` (`default`, `dot`, `square`, `dash`, `diamond`,
  `chevron`, `arrow`, `check`, or `icon`). With `bulletStyle: "icon"`, pass any
  active design system icon id in `bulletIcon` (never invent ids; read
  `lolly://assets` first).
- Leave `docTitle` empty (or at the default) to infer the running footer title
  from the first `# Heading`, or pass `docTitle` explicitly to override.
- Set `brandLogo: true` (plus optional `logoSize` and `logoPosition`) to show
  the active design system's declared logo on page 1. Never invent placeholder
  pills or hardcode hex colours when a brand token exists. Read
  `lolly://design-system/skills` for brand standards.
- Set `docDate` (for example `2026-12-30`) to add a tabular date line in the
  page-1 header.
- Pick `theme: "technical"` and `font: "SUSE Mono"` (or the brand's mono face)
  for engineering runbooks and operational guides; `sanctuary`, `editorial` and
  `swiss` cover reports, features and specifications.
- Export `pdf` for distribution and `md` for clean, normalised Markdown output.

Describe the connected tool with `lolly_describe_tool` before sending inputs.
Check `warnings` and any `notices` (for example a missing logo for the selected
paper background), and inspect rendered pages before delivery.
