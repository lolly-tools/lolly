---
name: lolly-signature
description: Create a clean handwritten signature graphic on transparency with nib styles and optional endorsement or archival stamp lockups using Signature (signature).
---

# Signature (signature)

`signature` renders a `1200x400` transparent signature graphic (`svg`,
`penpot`, `png`, `webp`, `avif`, `pdf`) from SVG stroke data, with four nib
styles (`monoline`, `fountain`, `brush`, `fine`) and four lockups
(`transparent`, `baseline`, `endorsement`, `stamp`).

Read [the Signature workflow](skill/workflow.md) for `urlKey` aliases, path
format differences, hook clamps and privacy notes. Read
[the actual input definitions](reference/inputs.json) for all fields and
defaults.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Draw or render a reusable transparent signature image or endorsement block | `signature` |
| Place a signature onto a PDF, optionally sign a Content Credential and lock the file | `sign` |

## Key rules

- **Default `strokes` is pre-filled**, not blank: pass `strokes: ""` to clear
  the sample curve.
- **`penWidth` clamps to `7` in `hooks.js`:** `tool.json` allows up to `18`,
  but `hooks.js` clamps `penWidth` to `[0.25, 7]`. Values above `7` render as
  `7`.
- **Two path modes:** uppercase `M...L...` polylines support Chaikin `smoothing`
  plus tapered polygon ribbons for `fountain` and `brush` (caps: `400` strokes,
  `6000` points). Rich curve paths (`C/Q/S/T/A/H/V/Z/m/l`, including the
  default) bypass smoothing and draw layered strokes instead.
- **No `jpg` format:** outputs preserve alpha (`transparentBg: true`).
- **Interactive pad is web-only:** drawing, undo and clear buttons require the
  web canvas; headless CLI/MCP runs pass `strokes` directly.
- **Browser-free ready:** `browser-free.json` reports `verdict: "resvg"` with
  all four measured cases inside bounds.
- **Privacy:** `signature` is **not** marked `privacy: "on-device"`. Avoid
  placing real personal signatures inside public share URLs or hosted calls.
