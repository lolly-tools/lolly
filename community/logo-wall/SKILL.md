---
name: lolly-logo-wall
description: Arrange multiple sponsor, partner or client logos into balanced grids, tiered walls, co-brand pairs, strips or step-and-repeat backdrops using Logo Wall (logo-wall).
---

# Logo Wall (logo-wall)

Use `logo-wall` to arrange a collection of logo assets into an even grid, a
tiered sponsor wall, a two-logo co-brand pair, a horizontal strip, or a
step-and-repeat press backdrop.

Choose a sibling tool when the job differs:

- `card` builds social tiles, OG images, quote cards, speaker cards or video
  title cards from text fields with an optional single logo.
- `wordmark` or `convert-image` handles typography or file conversion for a
  single mark rather than multi-logo layout.

Read [the logo-wall workflow](skill/workflow.md) for asset inputs,
transparency auto-flip rules, pixel-access limits and MCP/CLI/URL examples.
Read [the actual input definitions](reference/inputs.json) for choices and
defaults.

## Key rules

- Read `lolly://assets` before supplying `logos[].logo`. Never invent catalog
  asset IDs; use `/tools/logo-wall/assets/*.svg` only for placeholder mock-ups.
- Pick `arrangement`: `wall` (default grid, tiers or step-and-repeat), `pair`
  (first two non-empty logos only, with `joiner` and `plate`), or `strip`
  (single row/stack with `divider` and `caption`).
- Choose `style` (`classic`, `gallery`, `sanctuary`, `editorial`, `monolith`,
  `minimal`) and `ground` (`tint`, `lead`, `ink`, `surface`). `transparentBg`
  defaults to `true`, but setting `ground` or `background` turns it off unless
  `transparentBg` is set explicitly.
- Group sponsor levels with `logos[].tier` and `tierSizing` (`step` or `even`).
  Enabling `repeat` (`grid`, `brick`, or `checker`) ignores `tier`.
- Use `vectorizeAll: true` (or per-block `vectorize: true`) to flatten SVG
  marks losslessly to `inkColor`; tracing raster images requires pixel access.
- Export `svg`, `pdf`, `pdf-cmyk`, `eps`, `emf` or `dxf` for vector/print work,
  and `png`, `webp`, `jpg`, `avif` or `tiff` for slides and web pages.
