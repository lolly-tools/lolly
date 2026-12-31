# Countdown workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `countdown-timer` when checking look or aspect
options. Always set `"timerMode": "clip"` for rendered exports.

```json
{
  "toolId": "countdown-timer",
  "format": "mp4",
  "inputs": {
    "timerMode": "clip",
    "eventLook": "split-flap",
    "motionStyle": "cascade",
    "eventName": "Opening Keynote",
    "subheading": "Main Stage",
    "aspect": "screen-16x9"
  }
}
```

Pass the desired export length via the caller's video duration option (default
`10` seconds). Declared formats: `html`, `png`, `webm`, `mp4`.

## 2. Via local CLI

No input ID collides with reserved URL or CLI flags, so pass flags directly.
Use `--seconds=` to set how long the opening video counts down.

```bash
lolly run countdown-timer \
  --timerMode=clip \
  --eventLook=ring \
  --motionStyle=tick \
  --eventName="Opening Keynote" \
  --subheading="Main Stage" \
  --aspect=screen-16x9 \
  --seconds=30 \
  --export=mp4 \
  --output=keynote-countdown.mp4
```

Video and browser-based `png` capture run on the browser tier. Do not pass
`--timerMode=live` when requesting an export file.

## 3. URL-only / small-model recipe

Live interactive timer link (`5:00` default with `1m`, `5m`, `10m`, `15m`, and
`25m` preset buttons, Space to pause/resume, `R` to reset):

`/t/countdown-timer?timerMode=live&eventLook=classic&eventName=Workshop+Break`

Export-ready opening clip link:

`/t/countdown-timer?timerMode=clip&eventLook=sanctuary&motionStyle=steady&eventName=Welcome&subheading=Keynote+begins+shortly&aspect=screen-16x9&seconds=15`

Keep private event details out of public share links.

## 4. Gotchas and verification checklist

1. **`live` mode disables export:** `tool.json` declares a `when` rule that
   sets `export: false` and `webPreview: true` when `timerMode` is `"live"`.
   Switch to `timerMode: "clip"` for `mp4`, `webm`, `png`, or `html` output.
2. **Clip length comes from export duration:** In `clip` mode,
   `clock.__lollyFrameRender(t, seconds)` computes remaining time from
   `(1 - t) * (seconds || 10)`. A still `png` export captures `t=0` (full
   starting time). Live preview loops at 10 seconds unless driven by export.
3. **Reduced-motion behavior:** `tick`, `pulse`, and `cascade` CSS animations
   are gated behind `@media (prefers-reduced-motion: no-preference)`. When
   reduced motion is active, preview holds steady at the opening frame.
4. **Subtitle class mismatch in `template.html`:** The markup renders
   `<div class="ct-subtitle">` while the layout styles target `.ct-subheading`.
   Check `subheading` placement and legibility in exported frames before
   shipping, or place essential stage copy in `eventName` (max `120` chars).
5. **Pair `motionStyle` with look:** `cascade` staggers `.ct-flap-card` digit
   cards, so `cascade` reads best with `eventLook: "split-flap"`.
6. **Verify before delivery:** Confirm `timerMode: "clip"`, verify exact start
   time and `0:00` finish in the video, check `aspect` dimensions, and confirm
   `eventName` stays within two clamped lines.
