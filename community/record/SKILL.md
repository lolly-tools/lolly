---
name: lolly-record
description: Wrap a recorded camera take or uploaded video clip in editable intro and outro cards with animated overlays and shifted SRT/VTT sidecar subtitles using Record (record).
---

# Record (record)

Use `record` to compose a fixed three-frame filmstrip (intro card, camera clip
with overlays, outro card), film a live take with microphone and camera, and
export composited video (`mp4`, `webm`, `gif`, `webp-anim`) plus intro-shifted
subtitle sidecars (`srt`, `vtt`).

Choose a sibling tool when the job differs:

- `top-tail-recorder` (where installed) provides a preset-driven talking-head
  recorder rather than a free-canvas three-frame object editor.
- `voice-recorder` captures audio only without camera footage or bookend cards.
- `screencap` records the screen instead of a camera bookend stage.
- `captions` cleans, previews, and styles standalone SRT or VTT subtitle files.
- `trim` cuts a video clip without intro or outro cards.
- `audiogram` turns audio recordings into animated waveform videos.

Read [the record workflow](skill/workflow.md) for the `pageW + 56` strip
coordinate math, subtitle sidecar rules, and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Live filming requires a browser or desktop shell with `camera` and
  `microphone` permissions (`capabilities: ["camera", "microphone"]`). For
  headless CLI runs, supply a pre-recorded `clip` video asset or export
  `srt`/`vtt` sidecars only.
- Treat `transcript` as **sidecar subtitles only** (`sharePrivacy: "personal"`).
  Subtitles export to `.srt` or `.vtt` shifted forward by `introMs / 1000`
  seconds and are **not** burned into exported video frames.
- Keep `frames` fixed at `3` (`min: 3, max: 3`). Objects in `boxes` (`urlKey`:
  `bx`) use global strip coordinates with a `56 px` gap (`stride = pageW + 56`).
- Set `introMs` (`800..5000` slider, `300..8000` hook clamp), `outroMs`,
  `enterMs` (`200..1600` slider), and `clipFit` (`cover` or `contain`).
- Leave `autoCaption` at `false` unless on-device speech model download on
  first run is acceptable.
