# Screen Capture workflow

## 1. Via MCP (`lolly_render`)

MCP cannot trigger live screen capture. Use `lolly_render` only to crop a
dimensioned raster `shot` asset (or note that the user should open
`/t/screencap` in a browser for live capture).

```json
{
  "toolId": "screencap",
  "format": "png",
  "inputs": {
    "crop": { "x": 10, "y": 15, "w": 60, "h": 50 }
  }
}
```

Supported still formats: `png`, `jpg`, `webp`, `avif`, `tiff`. Use `jpg`, not
`jpeg`. No video formats appear in `render.formats`; recordings save straight
from the browser control bar via `host.export.file` as `.mp4` or `.webm`.

## 2. Via local CLI

```bash
# Crop/export with explicit dimensions when testing without live capture:
lolly run screencap \
  --crop='{"x":10,"y":15,"w":60,"h":50}' \
  --width=1920 \
  --height=1080 \
  --export=png \
  --output=cropped.png
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
`screencap` declares no short `urlKey` aliases. Setting `title`, `systemAudio`
or `micNarration` has no effect on CLI/MCP still renders; those inputs only
apply to interactive browser screen recording.

## 3. URL-only / small-model recipe

Editable link:

`/t/screencap?title=release-demo&systemAudio=true&micNarration=false`

For live Screenshot or Record screen capture, open `/t/screencap` directly in a
supporting desktop browser. `screencap` declares no short `urlKey` aliases;
use full input IDs.

## 4. Gotchas and verification checklist

1. **Interactive browser picker**: `Screenshot` and `Record screen` call
   `getDisplayMedia` through `host.recorder`. Browsers never allow a page to
   pre-select or list screens; cancelling the picker reports `NotAllowedError`
   ("Screen sharing was cancelled.").
2. **10-minute recording limit**: `MAX_MS = 600000` (10 minutes). The take is
   buffered in memory until Stop, with an announcement 10 seconds before
   auto-stop. Very long takes can consume substantial memory.
3. **Recordings bypass crop and re-encoding**: saved `.mp4` / `.webm` clips go
   through `host.export.file` unchanged and unwatermarked. Use `trim` to cut,
   mute, rotate or crop/compress follow-up copies.
4. **System audio platform limits**: `systemAudio: true` (default) captures
   whole-system sound reliably in Chrome on Windows and ChromeOS. Elsewhere you
   may get tab audio only or no audio.
5. **Denied microphone fallback**: when `micNarration: true` and mic access is
   blocked, recording still begins silently with a spoken/announced warning;
   the signed capture credential reflects actual `micActive` rather than the
   checkbox.
6. **Filename slugification**: `title` (default `"screen-recording"`) is
   lowercased and non-alphanumerics collapse to hyphens for the saved `.mp4` or
   `.webm` filename.
7. **Crop needs native pixel dimensions**: percentage window offsets apply only
   when `shot.width > 0 && shot.height > 0`. Dimensionless shots render whole
   with `object-fit: contain`. `x` clamps to `100 - w`, and `y` clamps to
   `100 - h`. Taking a new Screenshot resets `crop` to `{x:0, y:0, w:100, h:100}`.
8. **Empty placeholder is rendered on export**: the abstract screen SVG has no
   `data-export-hide`, and default manifest dimensions are **7680x4320** (8K)
   until a shot sets native dimensions. Confirm a real `shot` is loaded and
   check output dimensions before delivery.
9. **Format spelling**: JPEG uses `jpg`, not `jpeg`.
