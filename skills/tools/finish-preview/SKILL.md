---
name: lolly-finish-preview
description: Preview foil, spot UV, emboss, deboss and soft-touch matte print finishes on raster artwork and export the hard-edged printer spot plate using Finishes (finish-preview).
---

# Finishes (finish-preview)

`finish-preview` simulates physical print finishes on raster artwork and
exports the printer-ready spot plate separately when `plateView: true`. The
shiny finish simulation is **presentation only** and must never be sent to a
print house as the separation plate.

Read [the Finishes workflow](skill/workflow.md) for colliding CLI flags,
preview-vs-plate export fidelity and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and types.

## Choose the right finish or print tool

| Need | Tool |
| --- | --- |
| Simulated foil, spot UV, emboss/deboss, soft-touch matte and 1-bit spot plate | `finish-preview` |
| Photographic colour grading, LUTs, XMP presets or HDR/EXR masters | `darkroom` |
| Halftone, dither, risograph/misprint or other stylized photo effects | `filter` |

## Key rules

- **`width` and `height` collide with `RESERVED`:** on the CLI, pass
  `--input.width=<n>` and `--input.height=<n>` alongside `--width=`/`--height=`
  (default `1000 x 1000`, range `1` to `8000`).
- Flip `plateView: true` to export the deliverable: pure black `#000000` mask on
  white `#ffffff`, filter-free, with a strippable `#fp-plate-annotation` label
  (`<Finish> · prints as spot plate - overprint`).
- `strength` and `softness` are **preview only**: the plate is always
  full-strength ink with a hard-edged 0/255 mask (computed in OKLab, capped at
  `MASK_LONG_EDGE = 2048` px).
- Preview `pdf` rasterizes SVG filters into one RGB image (~150 dpi, capped at
  2000 px), and preview `pdf-cmyk` leaves that image XObject in DeviceRGB. For
  a true all-pixel CMYK plate deliverable, export `cmyk-tiff` with
  `plateView: true`.
- `emf`, `eps`, `eps-cmyk` and `dxf` are intentionally absent from
  `render.formats` because SVG-to-IR drops filters, masks and gradients.
- **Browser canvas required:** headless CLI/jsdom without a 2D `<canvas>`
  returns a placeholder (`Could not read this image`).
- Output format spelling is `jpg` (not `jpeg`).
