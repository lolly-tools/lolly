---
name: lolly-captions
description: Format, review and burn SRT or WebVTT subtitles over a video, audio or image still frame and export SRT, VTT, TTML (IMSC1.1), SCC (CEA-608) or JSON using Captions (captions).
---

# Captions (captions)

Use `captions` to load SRT or WebVTT subtitles (or transcribe a clip on-device
in the browser shell), review timing warnings, preview a burned-in cue at a
chosen timestamp and export `.srt`, `.vtt`, `.ttml`, `.scc` or `.json` files.

Compare with sibling tools:
- `audiogram` for animated waveform/spectrum videos with captions (`.srt` and
  `.vtt` sidecars only, no `.ttml`/`.scc`/`.json`).
- `record` for camera talking-head recordings with intro/outro bookends and
  separate `.srt`/`.vtt` sidecars shifted past the intro card (not burned in).

Read [the captions workflow](skill/workflow.md) for MCP/CLI/URL examples,
broadcast `.ttml`/`.scc` limits, warning checks and verification rules. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- **Still frames plus sidecars only**: `captions` does not export `mp4`, `webm`
  or `gif`. Render one frame at `time` (`urlKey: "t"`, 0 to 600 s) or export a
  caption format (`srt`, `vtt`, `ttml`, `scc`, `json`).
- Replace the sample default `transcript` (3 example cues) before delivery.
- Use British spelling `position: "centre"` (not `"center"`), and format `jpg`
  (not `jpeg`).
- Set `burnIn: false` to keep the exported image clean while sidecars carry all
  cues.
- `karaoke` shares each cue's duration evenly across words because SRT/VTT
  times cues rather than individual words.
- **Broadcast limits**: `ttml` writes IMSC1.1 Text Profile; `scc` writes
  CEA-608 pop-on CC1 at 29.97 fps and **refuses unsupported characters rather
  than dropping them**. SCC output has not yet been verified against a real
  broadcast tool.
- `transcript` carries `sharePrivacy: "personal"`; keep private transcripts
  out of URL query strings.
