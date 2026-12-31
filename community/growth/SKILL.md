---
name: lolly-growth
description: Generate deterministic, plotter-ready differential growth coral patterns from rings, lines, bursts, text, or logos using Growth (growth).
---

# Growth (growth)

Use `growth` to fold closed curves into organic coral-like vector paths ready
for pen plotters (`svg`, `dxf`, `eps`, `emf`), print PDFs, stills, or growth
animations. Every render is deterministic for the same inputs and `seed`.

Read [the growth workflow](skill/workflow.md) for simulation ceilings, logo
and text tracing caveats, motion export rules, and CLI/MCP recipes. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Organic, plotter-ready differential growth vector paths or animations | `growth` |
| Smooth multi-color mesh gradients and soft backdrops | `gradient` |
| Clean typographic logo lockups without outline distortion | `wordmark` |
| Plotter-ready road and water vector maps of a city | `street-map` |

## Key rules

- `seedShape` defaults to `burst` (`burst`, `ring`, `line`, `text`, `logo`).
  Text and logo seeds trace every contour and counter into separate loops.
- `growth` outputs pure `<path>` attributes (`fill="none"`, `stroke`,
  `stroke-width`) with zero embedded rasters. Mirror symmetry flips path
  coordinates directly instead of `scale(-1)` so PDF stroke weights stay true.
- Keep `grown: true` (default) for finished stills; set `grown: false` only
  when exporting motion (`gif`, `webm`, `mp4`, `webp-anim`) so the frame clock
  grows from the seed.
- Colours (`color1`, `color2`, `color3`) cycle per loop and rotate per
  symmetry stamp. A plain `ring` or `line` with `symmetry: "none"` draws only
  one loop, so only `color1` appears.
- `taper: true` takes effect only on multi-loop shapes (`burst`, `text`,
  `logo`).
- `seedShape: "logo"` traces dark opaque pixels (`alpha > 0.5`, `luma < 0.5`)
  on a canvas; light logos or DOM-less hosts fall back to a ring with a note.
