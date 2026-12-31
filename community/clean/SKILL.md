---
name: lolly-clean
description: Repair noise, mains hum, sibilance, clicks and room echo, optionally denoise speech, trim silent edges and normalise loudness on-device using Clean (clean).
---

# Clean (clean)

`clean` is an on-device audio/video cleanup utility (`privacy: "on-device"`,
`category: "utility"`). On audio files, it repairs defects, trims leading and
trailing silence, normalises loudness (LUFS) and limits true peak to `-1 dBTP`.
On single-track video files, it replaces the audio track while copying every
video packet unchanged.

Compare with sibling tools:
- `trim` to cut in/out timestamps, rotate, resize, cap file size (`maxMB`),
  mute, extract audio, or make GIFs, poster frames and contact sheets.
- `audiogram` to turn a recording into an animated waveform/spectrum video with
  captions.
- `strip-data` / Verify to remove metadata tags losslessly without decoding or
  re-encoding audio.

Read [the clean workflow](skill/workflow.md) for MCP (`lolly_transform`), CLI
(`--source=`), Node vs browser-tier limits and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and accepted
extensions.

## Key rules

- Pass files via `lolly_transform` (`file`) or CLI `--source=<path>` (or
  `--source=-` for stdin). **Never pass `--export=` or `--format=` on the
  CLI**; choose audio output with `--audioFormat=wav|mp3|m4a|opus`.
- **Node/CLI (Tier A) limits**: decodes WAV/ZzFXM only, writes **WAV only**
  (`mp3`/`m4a`/`opus` throw), and rejects GTCRN `denoise` (`light`/`strong`).
  Model-free repair (`repairNoise`, `repairHum`, `repairDeEss`, `repairDeclick`,
  `repairDereverb`) runs in Node when the audio DSP kernel is installed.
- **Video rules (browser shell)**: input video container wins over
  `audioFormat`; requires **exactly 1 video track and 1 audio track**; forces
  `trimSilence: false` to keep picture timing intact.
- Local cap is 512 MiB (`maxSize`); decoded MCP `lolly_transform` cap is
  **24 MiB**.
- All-silent files throw when `trimSilence: true` (default).
