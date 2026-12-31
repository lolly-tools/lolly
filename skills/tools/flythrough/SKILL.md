---
name: lolly-flythrough
description: Fly a 3D WebGL camera through a screenshot or layered SVG with extruded depth, keyframe poses and video export using Flythrough (flythrough).
---

# Flythrough (flythrough)

`flythrough` lifts a screenshot or SVG (`shot`) into a WebGL 3D scene and
animates a camera through keyframe `poses` (or a custom `kf` wire track). An
SVG with two or more liftable layers gains true parallax and extrusion; a
bitmap flies as one flat plane.

Read [the Flythrough workflow](skill/workflow.md) for `urlKey` aliases, camera
modes, WebGL caps and verification checks. Read
[the actual input definitions](reference/inputs.json) for pose fields and
defaults.

## Choose the right 3D tool

| Need | Tool |
| --- | --- |
| Fly a 3D camera through a screenshot or layered SVG | `flythrough` |
| Dress a 3D exhibition/event booth stand with sponsor artwork | `booth-studio` |
| Build a 3D landscape or stage SVG artwork, type and 3D models | `3d-studio` |

## Key rules

- **Browser / WebGL tier required:** loads vendored
  `/tools/flythrough/lib/three.min.js` (`LollyThreeGl`) and runs
  `singleInstance: true` (browsers cap ~16 WebGL contexts). Fails with
  `data-export-error` if WebGL or Three.js is unavailable.
- **No `RESERVED` collisions:** none of the 15 input ids or `urlKey` aliases
  collide with reserved flags.
- **Raster and video formats only:** `png`, `jpg`, `webp`, `webm`, `mp4`,
  `gif`, `avif`, `tiff`, `webp-anim` (default `1280 x 720`, output spelling
  `jpg`, not `jpeg`). No SVG, PDF or CMYK export.
- **Still exports from motion:** set `holdFrame: true` and `framePosition`
  (`0` to `100`, default `50`) to freeze a pose for stills; video exports
  ignore `holdFrame` and render the full flight.
- **SVG lift vs flat bitmap:** `host.lift.svg` needs at least 2 layers to
  separate depth; bitmaps, unliftable SVGs or hosts without `host.lift.svg`
  render as one plane. Default shot is `/tools/flythrough/assets/sample.svg`.
- **Stage & texture caps:** `hooks.js` scales canvas dimensions to fit max edge
  `4096` and `4096 x 2160` area; textures cap at `4096 px`.
