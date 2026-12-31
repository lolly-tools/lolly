# Trim workflow

`trim` is an on-device transform utility (`privacy: "on-device"`,
`isolate: true`, max 1 GiB locally; **24 MiB** decoded over MCP
`lolly_transform`). No watermark or provenance credential is added by
`exportFile`.

## 1. Via MCP (`lolly_transform`)

```json
{
  "toolId": "trim",
  "file": {
    "base64": "<base64-video-or-audio>",
    "name": "demo.mp4",
    "mime": "video/mp4"
  },
  "inputs": {
    "make": "clip",
    "start": 2.5,
    "end": 12,
    "cut": "reencode",
    "container": "mp4",
    "shareSize": "720",
    "maxMB": 10
  }
}
```

Do not use `lolly_render` for `trim`. Node has no `host.media.trim`, so MCP
escalates to the browser tier (Tier B); requests with browser tier disabled
fail explicitly. Decoded input bytes cannot exceed 24 MiB, and hosted MCP
uploads bytes to the server.

## 2. Via local CLI

No input ID collides with reserved CLI flags. **Never pass `--export=` or
`--format=`**. Without `--output`, raw bytes stream to stdout.

```bash
# Cut a video clip with clean re-encoded start (runs via browser tier):
lolly trim \
  --source=./demo.mp4 \
  --make=clip \
  --start=2.5 \
  --end=12 \
  --cut=reencode \
  --container=mp4 \
  --shareSize=720 \
  --output=./demo-trimmed.mp4

# Grab a PNG poster frame at 4 seconds:
lolly trim \
  --source=./demo.mp4 \
  --make=poster \
  --start=4 \
  --imageFormat=png \
  --output=./demo-poster.png

# Build a 12-frame JPEG contact sheet:
lolly trim \
  --source=./demo.mp4 \
  --make=sheet \
  --frames=12 \
  --imageFormat=jpeg \
  --output=./demo-contact-sheet.jpg

# Extract audio only:
lolly trim \
  --source=./demo.mp4 \
  --audioOnly=m4a \
  --output=./demo-trimmed.m4a
```

Suggested filename suffixes: `-trimmed.<ext>`, `-poster.<ext>`, or
`-contact-sheet.<ext>`.

## 3. URL-only / small-model recipe

URL mode **cannot** carry local media files. Direct the person to open
`/t/trim`, pick the file locally, adjust range/output settings and download the
result.

## 4. Gotchas and verification checklist

1. **Browser-tier mandatory**: `packages/node-shell` does not implement
   `host.media.trim`. Headless runs without a browser tier fail with
   `"Media trimming is not available in this app; it needs a browser with local media codecs."`
   Codec support depends on the host browser's WebCodecs runtime.
2. **Cut mode trade-offs**:
   - `cut: "exact"` (default) copies MP4/MOV packets from the prior key frame
     and marks frames before `start` as hidden lead-in; some editors and upload
     sites still display those frames. WebM and MKV re-encode the picture
     instead.
   - `cut: "reencode"` always re-encodes the picture so nothing before `start`
     remains in the file.
   - `cut: "keyframe"` keeps original packets and may start early at the prior
     key frame.
3. **`imageFormat` spelling trap**: pass `imageFormat: "jpeg"` (not `"jpg"`),
   or `"png"`. (`render.formats` lists `"jpg"`.)
4. **GIF hard cap**: `container: "gif"` throws if `end - start > 15` seconds.
   Frames export at 12 fps, scaled down to at most 960 px on the longer edge.
5. **Poster and contact sheet rules**: both require a video input (audio-only
   files throw). Poster caps the longer edge at 4096 px and ignores `end`.
   Contact sheets accept `frames` values `6`, `9`, `12`, `16` or `25` (default
   `12`).
6. **`audioOnly` overrides `container` and `mute`**: setting `audioOnly` to
   `m4a`, `opus` or `wav` disables `container` and `mute` in the UI and
   extracts audio directly.
7. **Rotation method**: `rotate` (`0`, `90`, `180`, `270` clockwise) writes an
   orientation flag on MP4/MOV with picture packets untouched; other formats
   redraw pixels.
8. **`end` validation**: when `make` is not `poster` and `end > 0`, `end` must
   exceed `start`. `end: 0` means the end of the source file.
9. **`maxMB` is best-effort**: allows at most 2 attempts (first pass plus 1
   retry) and never raises bitrate above the source. Check the report warning
   when the clip stays above target; shorten duration or lower `shareSize`.
10. Review post-write report lines for sync skew, orientation mismatches,
    colour-metadata changes and unmet size limits before delivery.
