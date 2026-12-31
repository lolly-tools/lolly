# Record workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `record` when checking `boxes` fields,
transitions, or font options. Supply `clip` when exporting composited video,
or pass `transcript` to produce intro-shifted `.srt` or `.vtt` sidecars.

```json
{
  "toolId": "record",
  "format": "srt",
  "inputs": {
    "introMs": 2200,
    "outroMs": 2400,
    "transcript": "1\n00:00:00,500 --> 00:00:03,000\nWelcome back to the channel.\n"
  }
}
```

With `introMs: 2200`, the exported SRT cue shifts to
`00:00:02,700 --> 00:00:05,200`.

For a composited video render with a pre-recorded clip, pass `format: "mp4"`
(or `"webm"`, `"gif"`, `"webp-anim"`) plus `clip` (`{ "id": "..." }`),
`pageW`, `pageH`, `clipFit`, `brandColor`, `accent`, and `boxes`.

Declared formats: `mp4`, `webm`, `srt`, `vtt`, `gif`, `webp-anim`.

## 2. Via local CLI

No input ID or `urlKey` (`bx` for `boxes`) collides with reserved URL or CLI
flags, so pass flags directly. Sidecar subtitle exports (`srt`, `vtt`) run
directly from hooks without a camera:

```bash
lolly run record \
  --introMs=2200 \
  --transcript=$'1\n00:00:00,500 --> 00:00:03,000\nWelcome back.\n' \
  --export=srt \
  --output=talk-shifted.srt
```

For landscape `1920 x 1080` bookends, adjust both `pageW`/`pageH` and every
`boxes[].x` value (`stride = 1920 + 56 = 1976`): frame 0 starts at `x = 0`,
frame 1 (camera overlay) starts at `x = 1976`, and frame 2 (outro) starts at
`x = 3952`.

## 3. URL-only / small-model recipe

Editable timing and layout link (keep `boxes` JSON, video clips, and personal
transcripts out of public URLs):

`/t/record?pageW=1080&pageH=1920&clipFit=cover&introMs=2200&outroMs=2400&enterMs=650&autoCaption=false`

`transcript` carries `sharePrivacy: "personal"` and should never be placed in
a shared URL.

## 4. Gotchas and verification checklist

1. **Camera and microphone tier:** Live capture needs a browser or desktop
   shell with `camera` and `microphone` access. Without a supplied `clip`, the
   middle frame shows a black background with a `data-export-hide` hint.
2. **Subtitles are sidecars, never burned in:** `template.srt` and
   `template.vtt` emit clean SRT/WebVTT shifted forward by `introMs / 1000`
   seconds. The video compositor does not render live subtitle cues per frame;
   upload the sidecar alongside the video.
3. **Fixed 3-frame global coordinate math:** `frames` is locked to `3` with a
   `56 px` gap (`stride = pageW + 56`). `hooks.js` assigns each object in
   `boxes` to the frame whose center column is closest to the box center.
   Changing `pageW` without offsetting frames 1 and 2 pulls objects onto the
   wrong frame.
4. **Font aliases and weight cap:** In `boxes`, `font` accepts `"sans"` and
   `"mono"` aliases in `hooks.js` (alongside the default option values declared
   in `reference/inputs.json`). Mono fonts clamp `weight` at `800`.
5. **Transition vocabulary and easing:** `boxes[].transition` supports 16
   values including `spin` and `none`; `transitionEase` accepts `""`,
   `linear`, `ease-out`, `ease-in`, `ease-in-out`, `overshoot`, `anticipate`,
   or `cubic-bezier(x1,y1,x2,y2)` with `x1, x2` inside `0..1`. `delay` clamps
   to `0..4000 ms`.
6. **On-device auto-captioning:** `autoCaption: true` downloads a speech model
   on first run. Keep `autoCaption: false` unless that download is expected.
7. **Verify before delivery:** Confirm `clipFit` (`cover` crops landscape takes
   in `1080 x 1920` portrait frames; use `contain` to avoid cropping), check
   `srt`/`vtt` timestamps after changing `introMs`, and inspect overlay box
   placement across all three frames.
