---
name: lolly-trim
description: Cut, rotate, resize, mute, size-limit, extract audio from, or grab a GIF, poster frame or contact sheet from audio and video files on-device using Trim (trim).
---

# Trim (trim)

`trim` is an on-device audio/video editing utility (`privacy: "on-device"`,
`category: "utility"`). After writing, the browser runtime re-opens the output
and checks copied tracks, A/V sync, orientation, colour info and target file
size.

Compare with sibling tools:
- `clean` for noise/hum/sibilance/click/echo repair, GTCRN speech denoising,
  edge-silence trimming and LUFS loudness normalisation.
- `screencap` for capturing live screen screenshots or recordings (up to 10 min)
  before trimming.
- `strip-data` / Verify for stripping metadata tags without changing video or
  audio streams.

Read [the trim workflow](skill/workflow.md) for MCP (`lolly_transform`), CLI
(`--source=`), browser-tier requirement, cut modes and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and accepted
extensions.

## Key rules

- **Browser-tier required**: `host.media.trim` is absent in Node. CLI and MCP
  escalate to the browser tier when available; otherwise they fail with a
  "needs a browser with local media codecs" error.
- Pass files via `lolly_transform` (`file`) or CLI `--source=<path>`. **Never
  pass `--export=` or `--format=` on the CLI**; pick output via `--make=`,
  `--container=`, `--audioOnly=` and `--imageFormat=`.
- **`imageFormat` uses `"jpeg"`** (not `"jpg"`), while `render.formats` lists
  `"jpg"`.
- GIF output (`container: "gif"`) enforces a hard **15-second limit** (12 fps,
  max 960 px long edge).
- `make: "poster"` and `make: "sheet"` work on **video only**; `end: 0` means
  the end of the file (and is ignored for `poster`).
- Local cap is 1 GiB (`maxSize`); decoded MCP `lolly_transform` cap is
  **24 MiB**.
