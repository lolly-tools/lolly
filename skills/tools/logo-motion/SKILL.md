---
name: lolly-logo-motion
description: Present the active design system's logo (or a custom logo) as a still or animated opening, end card, partnership lockup or square app icon using Logo in Motion (logo-motion).
---

# Logo in Motion (logo-motion)

Use `logo-motion` to frame a logo without altering the mark itself, across
four `piece` modes (`logo`, `endcard`, `partner`, `icon`), four arrangements,
four grounds, and six entrance animations.

Choose a sibling tool when the job differs:

- `logo-wall` lays out a grid of many sponsor or partner logos rather than a
  single lockup of up to 6 partners.
- `wordmark` designs a typographic wordmark graphic instead of placing an
  existing logo mark.
- `asset-export` resizes, pads, or converts a standalone logo file across
  raster and vector formats.
- `lottie-digi-ad` sequences multi-scene ads with Lottie assets.

Read [the logo-motion workflow](skill/workflow.md) for flat-SVG animation
limits, clip timing, and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `piece`: `logo` (default), `endcard`, `partner`, or `icon`.
  `heading` and `link` show only on `endcard` and `partner`; `partners`
  (max `6`) and `joiner` show only on `partner`; `iconShape` shows only on
  `icon`.
- Leave `logo` empty to let the tool pick the active design system's
  background-matched mark; uploading a custom `logo` places that file as
  supplied on every ground.
- Choose `arrive` (`none`, `fade`, `rise`, `uncover`, `build`, `pop`, `pass`).
  `build` and `pop` animate piece-by-piece only for flat SVGs (`2` to `28`
  shapes, no transforms, masks, filters, strokes, or live text); otherwise an
  `inputNotice` explains why the logo moves whole.
- Set `leave: true` for openings or loops that clear the frame after `hold`;
  `svg` exports keep the finished frame instead.
- Match video export length (`--seconds=`) to the computed `data-clip-ms`
  duration so animations finish cleanly.
- Use `jpg` (not `jpeg`) for JPEG exports. Declared formats also include `png`,
  `webp`, `svg`, `penpot`, `pdf`, `pdf-cmyk`, `cmyk-tiff`, `pptx`, `html`,
  `avif`, `tiff`, `eps`, `ico`, `mp4`, `webm`, `gif`, `apng`, and `webp-anim`.
