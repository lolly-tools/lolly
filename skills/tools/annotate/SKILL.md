---
name: lolly-annotate
description: Mark up local screenshots and images on-device with arrows, boxes, numbered step pins, callouts, highlighters and spotlight dims using Annotate (annotate).
---

# Annotate (annotate)

`annotate` is an on-device utility (`privacy: "on-device"`, `exportFile: true`)
that draws percentage-based visual marks over a local image (`JPEG`, `PNG`,
`WebP`, `GIF`, `SVG`, max `50` MiB) and exports the flattened picture at native
resolution with no watermark, provenance or upload.

Read [the Annotate workflow](skill/workflow.md) for `lolly_transform`, CLI
`--source=` syntax, mark geometry, OCR caveats and verification checks. Read
[the actual input definitions](reference/inputs.json) for all fields and
defaults.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Mark up a screenshot with arrows, boxes, numbered steps, callouts, highlights or spotlights | `annotate` |
| Frame a clean screenshot in a browser, phone, laptop or bare shadow window | `frame` |
| Permanently destroy sensitive regions in an image, SVG or PDF with verification | `redact` |

## Key rules

- **Never use `annotate` to hide sensitive data:** marks are visual markup,
  not verified redaction. Use `redact` for permanent blackout or PDF pages.
- **No PDF input:** accepted inputs are `jpg`/`jpeg`, `png`, `webp`, `gif`
  (flattened to frame 1) and `svg`. Export a PDF page as an image first.
- **Percentage coordinates:** `x`/`w` are percentages of picture width and
  `y`/`h` are percentages of height. For `arrow`, `w` and `h` are signed runs
  from tail to point (negative values point left or up).
- **Output format follows input MIME:** `exportFile` writes `jpeg` (`.jpg`,
  `q=0.92`), `png` (`.png`) or `webp` (`.webp`, `q=1`); GIF/SVG inputs export as
  `png`. Filename defaults to `<stem>-annotated.<ext>`.
- **Never pass `--file=` or `--export=` on the CLI:** use `--source=<path>`.
  Omitting `source` draws a placeholder preview on canvas, but `exportFile`
  throws `"Choose a picture first."`
- **Canvas required:** `exportFile` needs `host.raster.canRaster()` (browser
  canvas, or local CLI canvas support).
