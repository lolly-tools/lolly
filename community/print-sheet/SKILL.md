---
name: lolly-print-sheet
description: Impose one image or live Lolly tool link, or a set of them, n-up onto A4, Letter or A3 print sheets with crop marks, die lines and slug text using Print Sheet (print-sheet).
---

# Print Sheet (print-sheet)

Use `print-sheet` to lay out finished artwork images or live Lolly tool links
in a physical-millimetre grid across one or more `a4`, `a4l`, `letter`, or `a3`
pages with crop marks, sticker die lines, registration targets, or a press slug
line.

Choose a sibling tool when the source differs:

- `battlecards` turns table rows into one card per row or n-up tickets,
  coupons, and tiles rendered from plain text columns.
- `stationery` generates individual trimmed business cards, letterhead,
  compliments slips, name badges, and email signature blocks to place onto a
  print sheet.

Read [the print-sheet workflow](skill/workflow.md) for sheet caps, margin
thresholds, and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Supply artwork in `cells` as an array of `{ "art": { "id": "..." } }` rows
  pointing at asset IDs or live Lolly tool share links. Live links require a
  shell with `host.compose.renderUrl`; without compose, linked cells stay empty.
- Pick `fill` explicitly: `repeat` (default) cycles designs across `pages`
  sheets (capped at `20`), while `once` places each design once and computes
  enough pages for the whole list.
- Stay within `40` cells per sheet: when `rows * cols > 40`, `hooks.js` reduces
  `rows` (keeping `cols`) and emits a note.
- Leave enough `margin` (in mm) for print marks: corner `ticks` need about
  `2 mm`, `markStyle: "crosshair"` needs `4 mm` (with `ticks: true`), and
  `showSlug: true` needs `5 mm`.
- On the local CLI, pass `--input.pages=` and `--input.rows=` because `pages`
  and `rows` appear in CLI `VALUE_FLAGS`. URLs accept `pages=` and `rows=`.
- Export `pdf` or `pdf-cmyk` for press output, `svg` or `penpot` for vector
  editing, and `png` or `cmyk-tiff` for raster delivery.
