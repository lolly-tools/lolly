---
name: lolly-audiogram
description: Turn a voice clip or song into an animated waveform, spectrum or MilkDrop video with optional captions, audio excerpt export and SRT/VTT sidecars using Audiogram (audiogram).
---

# Audiogram (audiogram)

Use `audiogram` to record a voice note with live level coaching, animate an audio
clip in the active design system's colours, show timed subtitles, or export
`.srt`/`.vtt` sidecars alongside the video or audio excerpt. `audiogram`
replaces the deprecated `voice-recorder` (`listed: false`).

Compare with sibling tools:
- `voice-recorder` is deprecated; prefer `audiogram` for all new voice notes
  and mic level coaching.
- `record` for camera talking-head videos wrapped in animated intro and outro
  bookends.
- `captions` for burning subtitles over still video/image frames or exporting
  `.ttml`, `.scc` and `.json` subtitle files.
- `clean` for denoising, repairing hum/clicks/echo, trimming silent edges and
  loudness-normalising recordings.

Read [the audiogram workflow](skill/workflow.md) for MCP/CLI/URL examples,
decoder limits, caption precedence and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Node and CLI decode **WAV** and **ZzFXM** only. MP3, M4A, AAC, Ogg, Opus,
  FLAC, WebM and MP4 fail to decode headlessly and fall back to the seeded 8 s
  placeholder waveform; use a browser shell for compressed audio.
- Pick `style`: `bars`, `mirror`, `spectrum`, `wave`, `scope`, `ring`, `blob`,
  `ridge`, `dots`, or `milkdrop`. `milkdrop` requires WebGL2 (`host.viz`) and
  silently falls back to `bars` in headless renders and exported HTML.
- Pick `layout` (`bottom`, `center`, `overlay`, `overlay-top`,
  `overlay-center`, `minimal`) and `size` (`square` 1080x1080, `wide`
  1920x1080, `story` 1080x1920).
- `start` shifts the video, audio-only exports (`wav`, `mp3`, `m4a`, `opus`)
  and `.srt`/`.vtt` sidecars to begin at that second and run to clip end.
- `transcript` takes SRT or WebVTT (`sharePrivacy: "personal"`), but embedded
  script-audio word timings (`meta.tts.words`) win when present.
- `vizLook`, `vizBrand` and `credit` apply only when `style: "milkdrop"`. The
  artist credit stays visible even in `minimal` layout unless `credit: false`.
