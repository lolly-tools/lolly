---
name: lolly-redact
description: Permanently black out sensitive regions in JPEG, PNG, WebP, SVG or PDF files by rebuilding the file and verifying the output before delivery using Redact (redact).
---

# Redact (redact)

`redact` is an on-device privacy utility (`privacy: "on-device"`) that
destroys covered content under opaque bars, strips metadata, rebuilds the file
and runs a verification gate before returning any bytes.

Read [the Redact workflow](skill/workflow.md) for MCP (`lolly_redact`), CLI
(`--verify`), bar coordinates, gotchas and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and fields.

## Choose the right utility

| Need | Tool |
| --- | --- |
| Permanently black out words, faces or regions in image/SVG/PDF | `redact` (`lolly_redact`) |
| Strip metadata only (no bars, pixels/sound unchanged) | `strip-data` / `lolly prepare` / Verify |
| Reorder, rotate, merge, split, compress or sign PDF pages | `pages` |

## Key rules

- **Always supply at least one bar** with positive `w` and `h`. Both
  `exportFile` and `lolly_redact` reject empty bar lists.
- Bar coordinates are `page,x,y,w,h`: PDF bars in **points** from the page's
  top-left, image bars in **pixels** from the top-left.
- Default PDF mode (`keepText: false`) flattens pages to images at 200 DPI;
  `keepText: true` deletes covered content while keeping remaining text
  selectable and checking nothing remains under any bar.
- Default SVG mode rasterises to PNG; `svgVector: true` deletes touched SVG
  elements and requires browser-measured `n` marks (escalates to browser tier).
- Never pass `--export=` on the CLI. Pass `--verify` to confirm the self-check
  ran before bytes were written.
- **Invisible whole-image watermarks are not detected or removed** by `redact`.
