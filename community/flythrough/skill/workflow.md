# Flythrough workflow

`flythrough` renders a WebGL 3D flythrough (`1280 x 720` default) from a
`shot` asset. Declared `render.formats`: `png`, `jpg`, `webp`, `webm`, `mp4`,
`gif`, `avif`, `tiff`, `webp-anim` (`video.wait: 2`, `video.duration: 6`).
Output spelling is `jpg` (not `jpeg`). No SVG, PDF or CMYK outputs exist.

## 1. Via MCP (`lolly_render`)

Render an exploded landscape video clip:

```json
{
  "toolId": "flythrough",
  "format": "mp4",
  "width": 1280,
  "height": 720,
  "inputs": {
    "shot": {
      "source": "library",
      "id": "lolly/demo/lolly-spin",
      "_unresolved": true
    },
    "move": "landscape",
    "duration": 6,
    "loop": true,
    "background": "#0e1726",
    "light": 1,
    "shadow": 0.35,
    "floor": 0.25,
    "iso": false
  }
}
```

For a still frame partway through the flight, set `"format": "png"`,
`"holdFrame": true` and `"framePosition": 50` (with `"loop": true`, `50` is the
turn and `100` is home).

## 2. Via local CLI

No input ids or `urlKey` aliases collide with `RESERVED`:

```bash
# 6-second MP4 flythrough (requires browser/WebGL export tier):
lolly run flythrough \
  --shot=./architecture.svg \
  --move=immersive \
  --duration=6 \
  --loop=true \
  --seconds=6 \
  --export=mp4 \
  --output=./flythrough.mp4

# Held still PNG at the turn frame:
lolly run flythrough \
  --shot=./architecture.svg \
  --move=landscape \
  --holdFrame=true \
  --framePosition=50 \
  --export=png \
  --output=./flythrough-turn.png
```

Match `--seconds=` to `--duration=` (`1` to `30`, default `6`) for a clean
loop.

## 3. URL-only / small-model recipe

Compact `urlKey` aliases are safe to pass (none collide with `RESERVED`):

- Video export URL: `/t/flythrough?m=immersive&sec=6&lp=true&format=mp4&fps=60&seconds=6&codec=h264&export`
- Editable template: `/t/flythrough?template=coastal-atlas` (also `brand-starter`)

Top-level `urlKey` map: `shot` (`sh`), `move` (`m`), `duration` (`sec`),
`loop` (`lp`), `holdFrame` (`hold`), `framePosition` (`at`), `background`
(`bg`), `iso` (`iso`), `reverse` (`rev`), `light` (`lt`), `shadow` (`sd`),
`floor` (`fl`), `floorViewport` (`flv`), `poses` (`ps`), `camera` (`kf`).

Pose fields (`ps`): `label` (`n`), `depth` (`d`, `0.04`..`3`), `opacity` (`o`,
`0`..`1`), `extrude` (`x`, `0`..`1`), `scale` (`sc`, `0.2`..`3`), `tiltX` (`t`),
`tiltY` (`r`), `tiltZ` (`tz`), `offsetX` (`ox`), `offsetY` (`oy`), `fov` (`p`,
`20`..`85`), `distance` (`dz`, `custom` only), `height` (`y`, `custom` only).

## 4. Gotchas and verification checklist

1. **WebGL & `singleInstance`:** requires a browser tier with WebGL and
   `/tools/flythrough/lib/three.min.js`. Multi-edit views serialize previews
   because browsers cap ~16 WebGL contexts. Errors surface via
   `data-export-error`.
2. **SVG layering vs bitmap fallback:** `onInit`/`onInput` call
   `host.lift.svg(shotUrl)` (cached per URL). If the SVG has fewer than 2
   layers, is unliftable, is a bitmap, or the host lacks `host.lift.svg`, the
   shot renders as one flat plane. Unset `shot` falls back to
   `/tools/flythrough/assets/sample.svg` (`headland.svg` is also bundled).
3. **Camera overrides & `landscape`:** `move` options are `custom`,
   `landscape`, `immersive` (default), `glide`, `orbit`, `push-in` and `still`.
   A valid `camera` (`kf`) wire string (at least 2 sampled poses via
   `host.keyframes.sample`) overrides `move` and disables `landscape` mode.
   `iso: true` switches to orthographic projection and ignores `fov`.
4. **Pose reversal & bounds:** `reverse: true` reverses the pose array and
   flips `landscape` phase (`1 - s`). `depth` clamps to at least `0.04` to
   prevent z-fighting.
5. **Resolution caps:** `hooks.js` caps stage dimensions at max edge `4096`
   and `4096 x 2160` area; texture decoding also caps at `4096 px`. Island
   separation in `landscape` checks up to `min(12, floor(64 / layerCount))`
   islands.
6. **Verify before delivery:** confirm `duration` matches export `seconds`,
   verify `holdFrame` is only relied on for stills, inspect the turn frame
   (`framePosition: 50`) for clipping (`offsetX`/`offsetY`/`scale`), and note
   that `booth-studio` also borrows `flythrough`'s vendored `three.min.js`.
