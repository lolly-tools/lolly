# Booth workflow

`booth-studio` builds a procedural WebGL booth (`1600 x 1000` default) in
metres across four `design` shapes: `inline`, `corner` (default), `island` and
`kiosk`. Declared `render.formats`: `png`, `jpg`, `webp`, `webm`, `mp4`, `gif`,
`avif`, `tiff`, `webp-anim` (`video.wait: 2`, `video.duration: 6`). Output
spelling is `jpg` (not `jpeg`). `status` is `"experimental"`.

## 1. Via MCP (`lolly_render`)

Render a corner booth turntable MP4 (set `"watermark": false` only when you
explicitly want an unwatermarked export):

```json
{
  "toolId": "booth-studio",
  "format": "mp4",
  "width": 1600,
  "height": 1000,
  "inputs": {
    "design": "corner",
    "eventLook": "signal",
    "eventName": "Annual Summit",
    "standLabel": "Stand B14",
    "scene": "expo",
    "people": true,
    "transparentBg": false,
    "cameraMove": "orbit",
    "duration": 6
  }
}
```

Pass panel assets (`backWall`, `leftWing`, `rightWing`, `header`, `counter`,
`tower`, `screen`, `floor`) as resolved asset refs, along with optional
`<role>Fit` (`cover` or `contain`) and `<role>Framing` (`zoom`, `x`, `y`).

## 2. Via local CLI

No input ids collide with `RESERVED`:

```bash
# Transparent PNG mockup (requires browser/WebGL export tier):
lolly run booth-studio \
  --design=island \
  --backWall=./hero-wall.png \
  --header=./wordmark.svg \
  --headerFit=contain \
  --scene=bright \
  --transparentBg=true \
  --export=png \
  --output=./booth.png

# 6-second orbit turntable clip:
lolly run booth-studio \
  --design=corner \
  --backWall=./hero-wall.png \
  --transparentBg=false \
  --cameraMove=orbit \
  --duration=6 \
  --seconds=6 \
  --export=mp4 \
  --output=./booth-orbit.mp4
```

Match `--seconds=` to `--duration=` (`1` to `30`, default `6`) for a clean
loop.

## 3. URL-only / small-model recipe

`booth-studio` declares no short `urlKey` aliases; use full input ids and keep
private sponsor artwork out of URLs:

- Editable starter: `/t/booth-studio?template=brand-starter`
- Quick preview: `/t/booth-studio?design=corner&eventLook=orbit&scene=keynote&transparentBg=false`

## 4. Gotchas and verification checklist

### Panel dimensions (metres) and visibility

| Role | `inline` | `corner` | `island` | `kiosk` | Default fit |
| --- | --- | --- | --- | --- | --- |
| `backWall` | 3 x 2.5 | 3 x 2.5 | 4 x 2.6 | hidden | `cover` |
| `leftWing` | hidden | 3 x 2.5 | 2.5 x 2.6 | hidden | `cover` |
| `rightWing` | hidden | hidden | 2.2 x 2.6 (`+x`) | hidden | `cover` |
| `header` | 3 x 0.45 | 3 x 0.45 | 4.3 x 0.55 | hidden | `contain` |
| `screen` | 1.1 x 0.62 | 1.1 x 0.62 | 1.4 x 0.79 | hidden | `cover` |
| `counter` | 1.4 x 0.9 | 1.4 x 0.9 | 1.8 x 0.9 | 1.2 x 0.9 | `contain` |
| `tower` | hidden | hidden | 0.8 x 2.3 | 0.9 x 2.4 | `contain` |
| `floor` | 2.4 x 2.4 | 2.4 x 2.4 | 3.6 x 2.4 | hidden | `cover` |

`island`'s `rightWing` faces outward (`+x`), opposite `leftWing`, because
panels are single-sided.

1. **Experimental watermark:** because `status` is `"experimental"` and
   `privacy` is unset, default exports add the experimental watermark unless a
   caller explicitly passes `watermark: false`.
2. **Backdrop hidden by default:** `transparentBg` defaults to `true`, which
   skips `background`, `bgColor2`, `gradientBg` and `bgImage` (image, video or
   tool link; Lottie falls back to `posterUrl`). Set `transparentBg: false` to
   show the gradient or bokeh hall photo (`bgBlur` default `12`).
3. **WebGL & shared Three.js dependency:** loads
   `/tools/flythrough/lib/three.min.js` (shared with `flythrough` in the
   community pack) and uses `singleInstance: true`. Cross-origin images without
   CORS headers taint the 2D composite canvas and fail WebGL texture upload.
4. **Motion & `eventLook`:** `cameraMove` (`static`, `orbit`, `arc`, `push-in`,
   `reveal`) affects video/animated exports only; stills always render the base
   `camera` pose. `easing` (`ease-in-out` or `linear`) applies to `arc`,
   `push-in` and `reveal`. `eventName` and `standLabel` only appear when
   `eventLook` is `signal` or `orbit` (never `classic`), filling empty panels.
5. **Scale cue:** `people: true` adds a `1.76 m` silhouette beside the stand.
6. **Verify before delivery:** confirm `design` matches the sponsor package,
   panel artwork aspect ratios match the metre table above, `transparentBg`
   matches the target format (use `false` for `jpg`/`mp4`), and watermark
   status matches the stakeholder request.
