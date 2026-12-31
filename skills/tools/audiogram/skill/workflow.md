# Audiogram workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "audiogram",
  "format": "png",
  "inputs": {
    "title": "Slow is smooth, smooth is fast",
    "subtitle": "Field Notes Podcast · Ep. 41",
    "style": "wave",
    "layout": "bottom",
    "size": "square",
    "start": 0,
    "beat": true,
    "captions": true,
    "transcript": "1\n00:00:00,200 --> 00:00:03,400\nWe started with one question.\n\n2\n00:00:03,600 --> 00:00:07,000\nWhat holds steady when the system grows?\n"
  }
}
```

Supported formats: `png`, `webm`, `mp4`, `gif`, `webp-anim`, `html`, `wav`,
`mp3`, `m4a`, `opus`, `srt`, `vtt`, `apng`.

Pass `style: "milkdrop"` with `vizLook` (default `"bloom"`; 8 built-in Lolly
presets: `bloom`, `aurora`, `pulse`, `tunnel`, `vortex`, `kaleido`,
`watercolour`, `drift`, plus 92 `stock:*` community presets), `vizBrand` (`off`,
`subtle`, `strong`, `full`; default `"strong"`), and `credit` (default `true`).
Leave `audio` empty to render the deterministic 8 s speech-like placeholder.

## 2. Via local CLI

```bash
lolly run audiogram \
  --title="Morning briefing" \
  --subtitle="Weekdays at 06:00" \
  --style=bars \
  --layout=overlay \
  --size=wide \
  --titleMotion=rise \
  --export=mp4 \
  --output=briefing.mp4

# Export window-relative SRT sidecar matching `start`:
lolly run audiogram \
  --start=5 \
  --transcript="1\n00:00:05,500 --> 00:00:08,000\nHello listeners.\n" \
  --export=srt \
  --output=briefing.srt
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
`audiogram` declares no short `urlKey` aliases. In Node, `host.audio` decodes
**WAV** and **ZzFXM** sources only; compressed audio (MP3, M4A, AAC, Ogg, Opus,
FLAC, WebM, MP4) logs an info message and falls back to the placeholder wave.

## 3. URL-only / small-model recipe

Editable link:

`/t/audiogram?title=Morning+briefing&subtitle=Live+weekdays&style=wave&layout=bottom&size=square&start=0&beat=true`

`audiogram` has no short `urlKey` aliases; use full input IDs. Keep personal
transcripts out of URL query strings (`transcript` carries
`sharePrivacy: "personal"`). Local audio files cannot ride inside a URL.

## 4. Gotchas and verification checklist

1. **Node vs browser decoding**: CLI and Node MCP decode WAV and ZzFXM only.
   Open the browser shell for MP3, M4A, Opus, Ogg, AAC, FLAC, WebM or MP4.
2. **Adaptive frame budget**: `hooks.js` targets `MAX_FRAMES = 3600` at 30 fps
   down to a 6 fps floor. Clips up to 2 minutes run at full 30 fps; clips over
   10 minutes floor at 6 fps and grow the packed payload linearly. `scope` and
   `milkdrop` embed 1024-byte sample windows per frame (~3.7 MB near budget),
   far heavier than spectrum styles.
3. **MilkDrop availability**: `style: "milkdrop"` requires WebGL2 via
   `host.viz`. Headless renders, browsers without WebGL2 and standalone HTML
   exports silently draw `bars` instead and suppress the artist credit line.
4. **Audio track in video export**: to hear the clip in a browser-exported
   video, select "This tool's audio" as the audio track in the export options.
   Audio-only exports (`wav`, `mp3`, `m4a`, `opus`) emit the raw excerpt from
   `start` to clip end with no fade, gain or loudness normalisation.
5. **`apng` duration quirk**: `beforeExport` auto-matches clip length for
   `webm`, `mp4`, `gif` and `webp-anim` (when duration is not user-set), and
   clears default duration for audio-only formats, but does not auto-set
   duration for `apng`. Pass explicit seconds for `apng` exports.
6. **Caption precedence and grouping**: script-audio word timings
   (`meta.tts.words`) override `transcript`. The hook never runs speech
   recognition on its own; `autoCaption: true` invokes the shell's on-device
   transcriber and downloads the speech model on first use. Cue grouping caps
   at 42 characters, 5 s or 0.6 s gaps; `transcript` cues over 84 characters
   split proportionally.
7. **`beat` on speech**: `beat: true` has no effect when `bpm` is `null`
   (speech or ambient audio with no steady tempo).
8. **Auto-contrast notice**: if `ink` falls below 3:1 contrast against `bg`
   (plus `accent` in overlay or minimal layouts), the card switches to a
   readable design-system ink (or `#eef1f4` / `#101828`) and emits an
   `inputNotices.ink` message.
9. Check `titleMotion: "rise"` (hidden when `layout: "minimal"`) only on
   animated formats; stills always show the finished title. Confirm the
   placeholder waveform was not exported by mistake when real audio was meant.
