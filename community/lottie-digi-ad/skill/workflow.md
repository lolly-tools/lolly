# Lottie Ad workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `lottie-digi-ad` when checking scene fields or
size presets. Each scene carries its own `bgColor`, `fgColor`, `headline`,
`caption`, `anim` (Lottie asset ref), `animSize`, `hold`, and `transition`.

```json
{
  "toolId": "lottie-digi-ad",
  "format": "mp4",
  "inputs": {
    "size": "sq",
    "animated": true,
    "motion": "slide-up",
    "transDur": 0.6,
    "speed": 1,
    "loop": "play3",
    "scenes": [
      {
        "bgColor": "#111827",
        "fgColor": "#ffffff",
        "headline": "Build once.",
        "caption": "Ship everywhere.",
        "animSize": "large",
        "hold": 2.5,
        "transition": "inherit"
      },
      {
        "bgColor": "#ffffff",
        "fgColor": "#111827",
        "headline": "Try the demo",
        "caption": "yoursite.com",
        "animSize": "medium",
        "hold": 2.5,
        "transition": "pop"
      }
    ]
  }
}
```

Declared formats: `mp4`, `gif`, `webm`, `apng`, `png`, `svg`, `penpot`,
`svg-anim`, `webp`, `webp-anim`.

## 2. Via local CLI

No input ID collides with reserved URL or CLI flags, so pass flags directly.
Quote the JSON `scenes` array carefully.

```bash
lolly run lottie-digi-ad \
  --size=mrec \
  --animated=true \
  --motion=slide-up \
  --transDur=0.5 \
  --speed=1 \
  --loop=play3 \
  --scenes='[{"bgColor":"#111827","fgColor":"#ffffff","headline":"Fast deploys","caption":"Zero guesswork","animSize":"medium","hold":2,"transition":"inherit"},{"bgColor":"#ffffff","fgColor":"#111827","headline":"Start free","caption":"example.org","animSize":"large","hold":2,"transition":"pop"}]' \
  --export=gif \
  --output=banner-ad.gif
```

Use `--export=mp4`, `webm`, `gif`, or `apng` for animated output. Rendering
scenes and mounting `[data-lottie-src]` Lottie assets runs on the browser tier.

## 3. URL-only / small-model recipe

Editable setup link (keep large `scenes` arrays and Lottie asset refs in MCP
or CLI):

`/t/lottie-digi-ad?size=landscape&animated=true&motion=fade&transDur=0.6&speed=1&loop=play3`

Keep unreleased campaign copy or private animation URLs out of public links.

## 4. Gotchas and verification checklist

1. **`webp-anim` and `svg-anim` freeze on export:** `hooks.js` defines
   `ANIMATED_FORMATS = { gif: 1, webm: 1, mp4: 1, apng: 1 }`. Exporting
   `webp-anim` or `svg-anim` causes `beforeExport` to add `.lda-frozen`,
   outputting the resting final scene instead of the scene sequence. Use `mp4`,
   `webm`, `gif`, or `apng` for animated exports.
2. **Scene and duration ceilings:** `hooks.js` caps `scenes` at `12` (extra
   entries are dropped with a warning log). Export length is computed as
   `total / speed`, then capped at `16 s` for `gif`/`apng` and
   `Math.min(24, Math.floor(595 / fps))` for `mp4`/`webm`.
3. **Browser Lottie mounter required:** `template.html` has no `<script>` tag
   and emits empty `<div data-lottie-src="...">` containers. Without a shell
   that mounts Lottie players, animation boxes stay blank while copy and scene
   transitions still render.
4. **Decoupled opacity vs transform:** Opacity always ramps over at most
   `0.13 s` (`0.04 s` for `none`/cut) to avoid muddy blended frames in GIF and
   video, while transform eases across `transDur` (`0.2..1.5` slider,
   `0.15..1.5` hook clamp). Legacy transition names `slide` and `zoom` map to
   `slide-up` and `zoom-out`.
5. **Colour sanitizer and loop repeat:** Only hex (3/4/6/8), `rgb`/`rgba`,
   `hsl`/`hsla`, and `transparent`/`black`/`white`/`currentcolor` survive;
   invalid values fall back to `#0c322c`. `loop` (`loop`, `play3`, `once`)
   maps to encoder repeat `0`, `3`, and `-1` for `gif` and `apng`.
6. **Verify before delivery:** Check wide strips (`billboard`, `leaderboard`,
   `mobile`) where headlines switch to `white-space: nowrap`, confirm `animated`
   is `true` for motion exports, and review every scene's contrast and duration.
