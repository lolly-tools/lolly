---
name: lolly-darkroom
description: Grade photos and video with develop controls, levels/curves, HSL, film looks, .cube/.3dl LUTs, Adobe XMP presets, HDR editing and PSD/XCF layers using Darkroom (darkroom).
---

# Darkroom (darkroom)

`darkroom` is a browser-canvas photo and video colour-grading tool with
develop controls, levels and curves, 8-band HSL, black-and-white mixing, colour
balance, procedural film looks, `.cube`/`.3dl` LUTs, brand colour treatments,
spatial textures, HDR float editing and PSD/XCF layer stacks.

Read [the Darkroom workflow](skill/workflow.md) for colliding CLI flags,
LUT/XMP/HDR limits, format rules and verification checks. Read
[the actual input definitions](reference/inputs.json) for all 115 inputs.

## Choose the right image tool

| Need | Tool |
| --- | --- |
| Photographic colour grading, LUTs, XMP presets, curves, HDR/EXR, PSD/XCF layers | `darkroom` |
| Stylized graphic effects (halftone, scanline, posterize, voronoi, dither, ASCII, glitch, misprint) or logo/lower-third overlays | `filter` |
| Foil, spot UV, emboss/deboss finishes and spot plates | `finish-preview` |

## Key rules

- **`width` and `height` collide with `RESERVED`:** on the CLI, pass
  `--input.width=<n>` and `--input.height=<n>` alongside `--width=`/`--height=`
  (default `1080 x 1080`, range `1` to `8000`).
- Use output format spelling `jpg` (not `jpeg`). `openWith` accepts `png`,
  `jpg`, `jpeg`, `webp`, `avif`, `bmp`, `tiff` and `tif` as inputs.
- **Browser canvas required:** still grading needs a 2D `<canvas>`. Headless
  CLI without a canvas returns `"Preview renders in the browser"`, except pure
  maths `.cube` baking via `--bakeLut=true`.
- **HDR mode (`editingRange: "hdr"`):** caps at **8 megapixels**, forbids
  non-zero `pitch`/`yaw`, disables `splitPreview` and `levelsAuto`, rejects
  live camera frames, and rejects `svg`, `pdf`, `penpot`, `webm`, `mp4` and
  `psd` in `exportStill`.
- **LUT rules:** custom `.cube`/`.3dl` uploads (`maxSize: 16777216` bytes, grid
  caps `129` for `.cube` and `65` for `.3dl`) stay on-device and never travel
  in share links. Check `lolly describe darkroom` before picking preset LUTs;
  do not apply an S-Log3 preset to Rec.709 footage.
- **Provenance:** `renditionOf` records `c2pa.color_adjustments` on `image`
  unless `layers` is non-empty.
