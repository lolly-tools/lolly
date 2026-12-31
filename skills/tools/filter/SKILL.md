---
name: lolly-filter
description: Apply ten vector or raster photo effects (halftone, scanline, posterize, voronoi, duotone, pixel-stretch, misprint, dither, ASCII art, glitch) plus logo and lower-third overlays using Filter (filter).
---

# Filter (filter)

`filter` combines six vector effects (`halftone`, `scanline`, `posterize`,
`voronoi`, `dither`, `ascii`) and four raster effects (`duotone`,
`pixel-stretch`, `imperfections`, `glitch`), plus optional logo and lower-third
overlays and live-camera mode.

Read [the Filter workflow](skill/workflow.md) for colliding CLI flags,
per-effect formats, cell caps and verification checks. Read
[the actual input definitions](reference/inputs.json) for all 125 inputs.

## Choose the right image tool

| Need | Tool |
| --- | --- |
| Halftone, scanline, posterize, voronoi, dither, ASCII art (`.txt`/`.md`), pixel-stretch, misprint, glitch, quick duotone, overlays | `filter` |
| Photographic colour grading, curves, HSL, LUTs, XMP presets, HDR/EXR, PSD/XCF layers | `darkroom` |
| Simulated foil, spot UV, emboss/deboss finishes and spot plates | `finish-preview` |

## Key rules

- **`width` and `height` collide with `RESERVED`:** on the CLI, pass
  `--input.width=<n>` and `--input.height=<n>` alongside `--width=`/`--height=`.
  Notice the mismatch: `render.width`/`render.height` are `1080 x 1080`, while
  the `width`/`height` inputs default to `1000 x 1000` (range `1` to `8000`).
- Pick `effect` carefully because each option declares its own output formats:
  only `ascii` emits `txt` and `md`; `cmyk-tiff` and `webp-anim` are declared
  on `imperfections`; `emf` is declared on `halftone`, `dither` and `ascii`.
- Use output format spelling `jpg` (not `jpeg`); `openWith` accepts `png`,
  `jpg`, `jpeg`, `webp`, `avif`, `gif`, `svg` and `bmp`.
- **Browser canvas required:** pixel decoding needs a real 2D `<canvas>`. Note
  that `glitch` caps its working canvas at `1600 px` still (`1024 px` live).
- Set `noFilter: true` with `ovClear: true` to export a standalone logo or
  lower-third overlay (clear ground on PNG/WebP/GIF/APNG; surface colour on
  video).
- **Provenance:** `renditionOf` records `c2pa.filtered` on `image`.
