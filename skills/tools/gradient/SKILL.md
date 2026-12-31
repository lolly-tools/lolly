---
name: lolly-gradient
description: Build multi-colour gradients in six modes (blend, subdivide, mesh, warp, flow and 16 GPU field effects) with still SVG/raster or video-loop exports using Gradient (gradient).
---

# Gradient (gradient)

`gradient` builds `1600x900` backgrounds from 1 to 6 swatches using six modes:
`blend` (default, vector), `subdivide` (faceted vector Coons mesh), `mesh`
(smooth raster Coons mesh), `warp` (WebGL freeform field), `flow` (WebGL wave
loop) and `field` (16 WebGL2 GPU effects).

Read [the Gradient workflow](skill/workflow.md) for mode-specific controls,
format limits, WebGL requirements and verification checks. Read
[the actual input definitions](reference/inputs.json) for all 43 fields and
defaults.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Build a vector/mesh/warp/flow gradient, or one of the 16 GPU field effects | `gradient` |
| Open the unlisted legacy 16-effect GPU backdrop tool directly | `backdrop` |

## Key rules

- **`count` minimum is 2 outside `field` mode:** `hooks.js` clamps `count` to
  at least `2` for `blend`, `subdivide`, `mesh`, `warp` and `flow`. Only `field`
  accepts `count: 1`.
- **Format spelling is `jpg`**, never `jpeg`. `subdivide` and `mesh` export
  stills only; `blend` (with `animate: true`), `warp`, `flow` and `field` also
  export animated loops (`webm`, `mp4`, `gif`, `webp-anim`).
- **Vector vs WebGL rendering:** `blend` and `subdivide` emit SVG (`resvg`
  handles `subdivide` with `grain: 0` and `blur: 0`; `blend` filters and
  alpha-fading gradients escalate to the browser). `mesh` needs Canvas 2D; `warp`,
  `flow` and `field` need WebGL/WebGL2 and fall back to a static CSS wash in
  headless CLI jsdom.
- **Field clips do not loop cleanly:** `field` renders an `8`-second clip
  (`FIELD_CLIP`) with open-ended shader time.
- **GIF duration cap:** animated GIF exports are capped at `16` seconds; other
  video formats cap at `floor(595 / fps)` frames.
