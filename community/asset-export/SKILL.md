---
name: lolly-asset-export
description: Render any catalog asset ID, local image/SVG file or Lolly tool link out to SVG, PNG, JPG, WebP, PDF, CMYK print formats, ICO, EPS, DXF, EMF or ZIP using Asset Export (asset-export).
---

# Asset Export (asset-export)

`asset-export` is an unlisted (`listed: false`) context utility that frames and
converts an existing catalog asset ID, local file or Lolly tool URL into any of
15 output formats. It has **no `hooks.js`**.

Read [the Asset Export workflow](skill/workflow.md) for colliding CLI flags,
MCP/CLI/URL examples, browser-free limits and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and formats.

## Choose the right asset tool

| Need | Tool |
| --- | --- |
| Export an existing catalog asset or tool link to another format/size | `asset-export` |
| Design a new favicon or app-icon kit (badge, shape, manifest) | `icon` |
| Convert a local photo/image file directly with no catalog framing | `convert-image` / `lolly files convert` |

## Key rules

- **`width` and `height` collide with `RESERVED`:** on the CLI, bare
  `--width=`/`--height=` set export dimensions only; pass `--input.width=<n>`
  and `--input.height=<n>` to set the SVG `viewBox` inputs so framing matches
  the export size without unintended letterboxing.
- Pass the source asset via `src` (catalog ID, local path on CLI, or a Lolly
  tool embed URL). Vector assets stay vector through SVG and PDF.
- Pick `fit`: `contain` (default, whole asset) or `cover` (fills frame, may
  crop edges). Set `transparentBg: true` to drop the background rect.
- `asset-export` is **not** `privacy: "on-device"`. Never pass private tool
  URLs or secrets through `src` or public `/tool/asset-export.*` links.
- Records source conversion provenance (`renditionOf`: `c2pa.converted`) when
  Content Credentials are enabled.
