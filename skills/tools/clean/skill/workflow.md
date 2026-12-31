# Clean workflow

`clean` is an on-device transform utility (`privacy: "on-device"`,
`isolate: true`, max 512 MiB locally; **24 MiB** decoded over MCP
`lolly_transform`). All processing standardises on 48 kHz PCM with a `-1 dBTP`
true-peak limiter.

## 1. Via MCP (`lolly_transform`)

```json
{
  "toolId": "clean",
  "file": {
    "base64": "<base64-wav-or-audio>",
    "name": "interview.wav",
    "mime": "audio/wav"
  },
  "inputs": {
    "repairNoise": "light",
    "repairHum": "50",
    "repairDeEss": "light",
    "repairDeclick": true,
    "normalize": "-16",
    "trimSilence": true,
    "audioFormat": "wav"
  }
}
```

Do not use `lolly_render` for `clean`. Decoded input bytes cannot exceed
24 MiB. Remember that hosted MCP uploads bytes to the server; use local CLI or
a local MCP server for confidential recordings.

## 2. Via local CLI

No input ID collides with reserved CLI flags. **Never pass `--export=` or
`--format=`**; select audio output with `--audioFormat=`. Without `--output`,
bytes stream to stdout.

```bash
# Clean a WAV file using model-free DSP (runs in Node Tier A):
lolly clean \
  --source=./interview.wav \
  --repairNoise=light \
  --repairHum=60 \
  --repairDeEss=light \
  --repairDeclick=true \
  --repairDereverb=light \
  --normalize=-16 \
  --trimSilence=true \
  --audioFormat=wav \
  --output=./interview-clean.wav

# Stdin pipeline (audio WAV):
cat ./voice.wav | lolly clean --source=- --normalize=-14 > ./voice-clean.wav
```

Suggested filename pattern: `<base>-clean.<ext>`.

## 3. URL-only / small-model recipe

URL mode **cannot** carry local audio or video files. Direct the person to open
`/t/clean`, pick the file locally, adjust settings and download the result.

## 4. Gotchas and verification checklist

1. **Node Tier A vs browser shell**:
   - In Node/CLI, `host.audio.clean` accepts **WAV** (and ZzFXM) inputs and
     writes **WAV** only. Choosing `mp3`, `m4a` or `opus` throws and requires a
     browser shell.
   - `denoise` (`light` at 55% blend, `strong` at 100% blend) uses the
     on-device GTCRN speech model and throws in Node. Use the browser shell for
     `denoise`, or stick to model-free `repair*` controls in CLI.
   - Model-free `repair*` controls require the optional audio DSP kernel in
     packaged Node installs; if absent, repair fails explicitly rather than
     skipping silently.
2. **Processing order**: model-free repair (`repairNoise`, `repairHum`,
   `repairDeEss`, `repairDeclick`, `repairDereverb`) runs first, then optional
   GTCRN `denoise`, then `trimSilence` (-60 dBFS / `0.001` sample threshold),
   then LUFS `normalize` (`-16` podcast, `-14` streaming, `-23` broadcast, or
   `off`), then true-peak limiting at `-1 dBTP`.
3. **Video input rules (browser shell)**:
   - Source video container wins (`mp4`, `mov`, `webm`, `mkv`); `audioFormat`
     applies only to audio-only files.
   - `webm` and `mkv` remux cleaned audio as Opus; `mp4` and `mov` remux as M4A.
   - Requires **exactly one picture track and one audio track**; multi-track
     videos fail instead of silently dropping extra tracks.
   - **`trimSilence` is forced `false` on video** to preserve video timing and
     edge silence.
4. **Silent files fail**: with `trimSilence: true` (default), input with no
   sample above `-60 dBFS` throws `"silence trimming found no audible signal"`.
5. **Stdin loses file extension**: `--source=-` sets `name: "stdin"` and
   `mime: "application/octet-stream"`, so pass a file path for video remuxing.
6. **Audition preview cap**: in-app playback previews cap at 8 MB for encoded
   audio or a 30 s PCM WAV excerpt for larger/video outputs. Download the
   finished file to hear the full result.
7. Confirm the output format, duration, loudness target and track integrity
   (for video) before delivery.
