---
name: lolly-countdown-timer
description: Run an interactive live countdown timer in the browser or export a branded opening countdown video (MP4/WebM/PNG/HTML) using Countdown (countdown-timer).
---

# Countdown (countdown-timer)

Use `countdown-timer` either as a full-screen interactive browser timer
(`timerMode: "live"`) or as a deterministic event-opening countdown video
(`timerMode: "clip"`) with seven visual looks and four aspect ratios.

Choose a sibling tool when the job differs:

- `logo-motion` creates animated logo reveals, end cards, partnership lockups,
  and app icons without a countdown clock.
- `agenda` produces multi-session conference timetables, signage screens, and
  slide decks.
- `lottie-digi-ad` sequences multiple animated ad scenes carrying Lottie
  assets rather than a single timer screen.

Read [the countdown-timer workflow](skill/workflow.md) for live-vs-clip export
rules, aspect sizes, and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Switch `timerMode` to `"clip"` before exporting. `timerMode: "live"` (the
  default) sets `export: false` and `webPreview: true`, leaving only `save`
  enabled in the UI.
- Set the clip countdown length via the export duration (`--seconds=` in CLI,
  default `10` s). There is no separate duration input in `tool.json`.
- Pick `eventLook` from `classic` (default), `signal`, `orbit`, `sanctuary`,
  `split-flap`, `ring`, or `brutal`, and `motionStyle` from `steady` (default),
  `tick`, `pulse`, or `cascade`.
- Pick `aspect` to match the stage: `screen-16x9` (`1600 x 900`), `square-1x1`
  (`1080 x 1080`), `vertical-9x16` (`1080 x 1920`), or `banner-wide`
  (`1600 x 480`).
- Export `mp4` or `webm` for playback video, `html` for a self-contained web
  page, or `png` for the `t=0` opening frame.
