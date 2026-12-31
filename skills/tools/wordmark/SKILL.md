---
name: lolly-wordmark
description: Generate pure-path vector wordmarks and typographic lockups outlined via HarfBuzz so recipients need no installed font, using Wordmark (wordmark).
---

# Wordmark (wordmark)

Use `wordmark` to turn short text (plus an optional subtitle) into pure SVG
`<path>` outlines in the active design system's sans or mono font. Exports
render identically without the font installed and run browser-free via resvg
for Latin text supported by the resolved font.

Read [the wordmark workflow](skill/workflow.md) for lockup styles, CLI flags,
print/CAD formats, and script fallback limits. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Horizontal wordmark, masthead, framed lockup, pill badge, or print/CAD SVG/EPS/DXF | `wordmark` |
| Square favicon, multi-size `.ico`, app icon, or PWA icon kit zip | `icon` |

## Key rules

- On the CLI, pass **`--input.text=`** for the wordmark string (`text` is in
  CLI `VALUE_FLAGS`, though not in URL-mode `RESERVED`).
- Format spelling matters: `tool.json` declares **`jpeg`** (not `jpg`), plus
  `svg`, `penpot`, `emf`, `eps`, `eps-cmyk`, `dxf`, `pdf`, `pdf-cmyk`,
  `cmyk-tiff`, `tiff`, `png`, `webp`, and `avif`.
- Non-Latin or complex scripts missing from the resolved font (Cyrillic,
  Greek, CJK, Arabic, emoji) fall back to live `<text>` (requiring the font at
  view time) and are refused by browser-free rendering.
- `style: "editorial-caps"` forces uppercase when `textCase` is `"as-typed"`
  and enforces a minimum tracking of `round(size * 0.14)`.
- `style: "pill-badge"` automatically chooses `#111111` or `#ffffff` ink for
  contrast against `accent` rather than reading `color`.
- `text` caps at 120 characters and `subheading` caps at 160 characters.
