---
name: lolly-booth-studio
description: Dress a procedural 3D event booth (inline, corner, island or kiosk) with sponsor panel artwork and render stills or turntable clips using Booth (booth-studio).
---

# Booth (booth-studio)

`booth-studio` renders a procedural WebGL 3D exhibition stand dressed with
role-based sponsor artwork (`backWall`, `leftWing`, `rightWing`, `header`,
`counter`, `tower`, `screen`, `floor`) that persists across design switches.

Read [the Booth workflow](skill/workflow.md) for panel dimensions in metres,
transparency rules, WebGL requirements and verification checks. Read
[the actual input definitions](reference/inputs.json) for all 49 inputs.

## Choose the right 3D tool

| Need | Tool |
| --- | --- |
| 3D event/sponsor booth mockup (`inline`, `corner`, `island`, `kiosk`) | `booth-studio` |
| 3D landscape or staging SVG artwork, type and 3D models | `3d-studio` |
| 3D camera flythrough of a screenshot or layered SVG | `flythrough` |

## Key rules

- **Experimental watermark default:** `booth-studio` has
  `status: "experimental"` and no `privacy: "on-device"` field, so exports are
  watermarked by default unless a caller explicitly passes `watermark: false`.
- **Browser / WebGL tier required:** borrows
  `/tools/flythrough/lib/three.min.js` from `flythrough` and sets
  `singleInstance: true` (browsers cap ~16 WebGL contexts).
- **No `RESERVED` collisions:** none of the 49 input ids collide with reserved
  flags (no `urlKey` aliases are declared).
- **Raster and video formats only:** `png`, `jpg`, `webp`, `webm`, `mp4`,
  `gif`, `avif`, `tiff`, `webp-anim` (default `1600 x 1000`, output spelling
  `jpg`, not `jpeg`). No SVG, PDF or CMYK export.
- **`transparentBg` defaults to `true`:** while enabled, `background`,
  `bgColor2`, `gradientBg` and `bgImage` are all ignored/overridden. Set
  `transparentBg: false` to display a studio gradient or hall backdrop.
- **`cameraMove` applies to motion only:** stills always render the base
  `camera` pose (`fov`, `rotation`, `tilt`, `zoom`, `pan`).
