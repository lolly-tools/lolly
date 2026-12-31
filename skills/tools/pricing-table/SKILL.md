---
name: lolly-pricing-table
description: Build branded multi-tier pricing sheets and feature comparison matrices with ticks, crosses, buttons and a featured plan using Pricing (pricing-table).
---

# Pricing (pricing-table)

Use `pricing-table` to compare plans, editions, or products across columns with
ticks, crosses, text values, optional call-to-action buttons/links, and one
highlighted plan.

Compare with sibling tools:
- `quote` (Sales Quote) for customer-specific line-item estimates with subtotal,
  discount and tax calculations.
- `scorecard` for criteria scored against a numeric scale with progress bars.
- `card` for single promo or announcement tiles.
- `quote-card` for quotation graphics and citations.
- `brief` for narrative one-page Markdown memos.

Read [the pricing-table workflow](skill/workflow.md) for table grammar, named
rows, cell markers, MCP/CLI/URL examples and overflow rules. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Put plans and features in `data` (URL alias `t`) as `{ "columns": [...],
  "rows": [[...]] }`. Column 0 holds feature names; columns 1..n are plans.
- Set `kind`: `plans` (default; row 0 of `rows` is the price line) or
  `comparison` (all rows are feature rows).
- Named rows (case-insensitive first cell, first match wins): `Tagline` /
  `Subtitle`, `Button` / `CTA` / `Action`, and `Link` / `Links` / `URL` /
  `Href`. Once a `Button` row exists, an empty cell hides the button for that
  plan rather than falling back to global `cta`.
- Cell grammar: `yes`, `y`, `true`, `check`, `tick`, `included` (or check
  glyphs) draw ticks; `no`, `n`, `false`, `x`, `cross`, hyphen, en dash, em
  dash (or cross glyphs) draw crosses; leading `> `, `< `, `^ `, or `v ` render
  arrow glyphs.
- Use `visualStyle` (`classic`, `sanctuary`, `editorial`, `contrast`) rather
  than `style`, and omit `ink` (text color derives automatically from
  `background`).
- `highlight` counts plan columns from `1` (`0` = none, max `8`).
- `pricing-table` refuses export if plan columns drop below 120 px on
  non-tall canvases; widen the canvas, drop columns, or switch to a tall ratio.
