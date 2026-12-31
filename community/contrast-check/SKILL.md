---
name: lolly-contrast-check
description: Check a text and background hex pair, or every pairing in the active design system palette, against WCAG 2.1 and APCA with colour-vision simulations using Contrast (contrast-check).
---

# Contrast (contrast-check)

`contrast-check` evaluates foreground/background legibility against WCAG 2.1
ratios, APCA Lc bands and four vision simulations (protanopia, deuteranopia,
tritanopia and Rec.709 greyscale). It renders a visual sheet (`svg`, `penpot`,
`png`, `pdf`, `jpg`, `webp`, `avif`) plus structured `csv` and `json` reports.

Read [the Contrast workflow](skill/workflow.md) for MCP, CLI, URL recipes,
browser-tier caveats and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and options.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Audit one colour pair or the active palette for WCAG 2.1, APCA and vision deficiencies | `contrast-check` |
| Generate a full palette with harmony accents, OKLab ramps and DTCG tokens | `color-palette` |

## Key rules

- **Hex colours only:** `color` and `background` accept `#rgb` or `#rrggbb`.
  Alpha hex (`#rrggbbaa`) and CSS colour names fall back to `#111827` and
  `#ffffff`.
- **Format spelling is `jpg`**, never `jpeg`. Structured reports use `csv` or
  `json`.
- **Two modes:** `pair` (default, fixed `1600x1000`) shows both WCAG 2.1 and
  APCA Lc plus an optional nearest AA fix; `palette` grows dynamically to cover
  every unique swatch in the active design system tokens.
- **`metric` applies only in `palette` mode.** APCA reports Lc without
  size-free pass/fail grades and flags only pairs below Lc `30`.
- **Browser tier required:** `browser-free.json` sets `verdict: "browser"`
  because palette grounds, fallback glyphs and long large-text rows diverge in
  `resvg`.
- If `mode: "palette"` runs on a blank design system with no colour tokens, the
  sheet falls back to `pair` mode and prints a note.
