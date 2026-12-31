---
name: lolly-screencap
description: Capture a live screen, window or browser tab as a screenshot or up to 10-minute recording in the browser, or crop a raster screenshot pixel-identically using Screen Capture (screencap).
---

# Screen Capture (screencap)

Use `screencap` in a browser shell to take a screenshot or record your screen,
window or tab (with optional system audio and microphone narration), or use any
shell to crop an existing raster image using percentage coordinates without
resampling.

Compare with sibling tools:
- `frame` to wrap screenshots inside styled browser or device mockups.
- `record` for camera talking-head videos with animated intro/outro bookends.
- `trim` to cut, rotate, mute, downscale or convert a saved `.mp4`/`.webm`
  screen recording afterwards.

Read [the screencap workflow](skill/workflow.md) for MCP/CLI/URL examples,
browser permissions, recording limits and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- **Live capture is browser-only and interactive**: Screenshot and Record
  screen use `getDisplayMedia` (`capabilities: ["screen", "microphone"]`) and
  always show the browser picker. CLI and MCP cannot capture screens; they can
  only crop a supplied `shot` image asset.
- **Still exports vs recordings**: `render.formats` contains stills only
  (`png`, `jpg`, `webp`, `avif`, `tiff`; use `jpg`, not `jpeg`). Video
  recordings save directly via `host.export.file` as `.mp4` or `.webm`
  (unwatermarked, uncropped, up to **10 minutes**).
- `crop` is `{x, y, w, h}` in percentages (`0`..`100`; `w`/`h` min `0.01`).
  Exact-pixel cropping requires `shot.width` and `shot.height`; dimensionless
  images fall back to uncropped `contain`.
- Exporting with no `shot` renders the visible abstract placeholder SVG at the
  default **7680x4320** (8K) canvas size unless overridden.
- `systemAudio` captures whole-system sound reliably only in Chrome on Windows
  and ChromeOS; other platforms often yield tab audio only or silence.
