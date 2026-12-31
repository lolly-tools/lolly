# Gradient workflow

`gradient` (`1.5.0`, `isolate: true`) renders `1600x900` backgrounds across six
`mode` choices: `blend` (default), `subdivide`, `mesh`, `warp`, `flow` and
`field`. Manifest `render.formats`: `svg`, `penpot`, `png`, `jpg`, `webp`,
`avif`, `webm`, `mp4`, `gif`, `pdf`, `tiff`, `webp-anim`.

## 1. Via MCP (`lolly_render`)

Vector `subdivide` gradient (browser-free when `grain: 0` and `blur: 0`):

```json
{
  "toolId": "gradient",
  "format": "svg",
  "inputs": {
    "mode": "subdivide",
    "count": 4,
    "color1": "#0ea5e9",
    "color2": "#1e3a8a",
    "color3": "#f2a65a",
    "color4": "#0f766e",
    "rows": 4,
    "cols": 4,
    "curvature": 70,
    "detail": 1,
    "grain": 0,
    "blur": 0
  }
}
```

Animated GPU `field` still (browser/WebGL2 tier):

```json
{
  "toolId": "gradient",
  "format": "png",
  "inputs": {
    "mode": "field",
    "effect": "silk-flow",
    "count": 3,
    "color1": "#0ea5e9",
    "color2": "#1e3a8a",
    "color3": "#2fb6a3",
    "background": "#0b1021",
    "brandInfluence": "strong",
    "intensity": 60,
    "density": 45,
    "phase": 35
  }
}
```

For `blend` and `warp`, set `pos1`..`pos6` as `{ "x": 0..100, "y": 0..100 }`.

## 2. Via local CLI

No input id in `gradient` collides with `RESERVED` CLI flags. Pass vector
position fields with dot notation (`--pos1.x=20 --pos1.y=30`), never a packed
string.

```bash
# Crisp vector subdivide SVG (passes resvg browser-free check):
lolly gradient --mode=subdivide --count=4 --color1=#0ea5e9 --color2=#1e3a8a --color3=#f2a65a --color4=#0f766e --rows=4 --cols=4 --curvature=70 --detail=1 --grain=0 --blur=0 --output=./mesh.svg

# Default blend mode with custom dot positions as JPG (never jpeg):
lolly gradient --mode=blend --count=3 --color1=#ff9a8b --color2=#f2a65a --color3=#ffd3bd --pos1.x=15 --pos1.y=25 --blend=screen --spread=95 --blur=10 --grain=30 --export=jpg --output=./sunset.jpg

# Flow wave loop video (MP4, browser/WebGL tier):
lolly gradient --mode=flow --count=4 --color1=#0ea5e9 --color2=#a78bfa --color3=#f472b6 --color4=#0b1021 --flowSpeed=12 --waveScale=100 --waveAmp=70 --angle=35 --seed=12 --export=mp4 --output=./flow.mp4
```

## 3. URL-only / small-model recipe

All inputs except large hand-dragged `meshData` fit in query parameters:

- Vector subdivide SVG:
  `/tool/gradient.svg?mode=subdivide&count=4&color1=%230ea5e9&color2=%231e3a8a&color3=%23f2a65a&color4=%230f766e&rows=4&cols=4&curvature=70&detail=1&grain=0&blur=0`
- Editable blend with drift:
  `/t/gradient?mode=blend&count=3&color1=%23ff9a8b&color2=%23f2a65a&color3=%23ffd3bd&pos1.x=15&pos1.y=25&animate=true&speed=12`
- Field effect preview:
  `/t/gradient?mode=field&effect=metaballs&count=2&color1=%232fb6a3&color2=%230b1021&background=%230b1021&phase=35`

## 4. Gotchas and verification checklist

1. **`mode` restricts practical formats:** `blend` and `subdivide` emit true
   SVG vectors; `mesh`, `warp`, `flow` and `field` emit `<canvas>` or GPU DOM
   layers meant for raster formats (`png`, `jpg`, `webp`, `avif`). `subdivide`
   and `mesh` are static (no video loops).
2. **`browser-free.json` reality:** although `verdict` is `"resvg"`,
   `gradient-default` (noise filter `feTurbulence` and blend mode inside a
   filtered group), `gradient-sunset-screen` and even `gradient-plain-noblur`
   (radial gradients fading through transparency) are refused and escalate to
   headless Chromium. Only `subdivide` with `grain: 0` (and `blur: 0`) stays
   inside `resvg`.
3. **WebGL / CLI jsdom fallback:** `mesh` draws via Canvas 2D, `flow` and `warp`
   require WebGL, and `field` requires WebGL2 (13 Paper Shaders fragments plus
   `silk-flow`, `prism-bloom` and `liquid-contours`). In CLI jsdom or browsers
   without WebGL2, `field`, `flow` and `warp` show a flat CSS gradient wash.
4. **`effect: "warp"` vs `mode: "warp"`:** `mode: "warp"` is the freeform
   Shepard inverse-distance method sharing `blend` controls (`pos1..6`,
   `spread`, `animate`). `effect: "warp"` exists only under `mode: "field"` and
   is a separate shader effect.
5. **16 `field` effects:** `metaballs`, `smoke-ring`, `voronoi`, `neuro-noise`,
   `perlin-noise`, `dithering`, `warp`, `spiral`, `swirl`, `silk-flow`,
   `prism-bloom`, `liquid-contours`, `dot-orbit`, `god-rays`, `color-panels`,
   `pulsing-border`. `brandInfluence` (`off`, `subtle`, `strong`, `full`,
   default `full`) applies only to `silk-flow`, `prism-bloom` and
   `liquid-contours`. `density` is hidden for `dithering`. `speakerSide`
   (`center`, `left`, `right`) applies only when `eventLook` is `signal` or
   `orbit`.
6. **Loop lengths and caps:** `blend`/`warp` drift loops run `speed` seconds
   (`4..24`, default `12`) when `animate: true`; `flow` loops run `flowSpeed`
   seconds (`4..60`, default `20`). `field` clips default to `8` seconds and
   **do not loop cleanly**. GIF exports cap at `16` seconds; other animated
   formats cap at `floor(595 / fps)` frames unless overridden by the caller.
7. **`meshData` and `count` rules:** `count` clamps to `2..6` for every mode
   except `field` (`1..6`). `meshData` uses `R.C:x,y,hex[,Edx~dy]...;...` (no
   `#`, max `4000` chars); stale strings whose dimensions disagree with `rows`
   and `cols` are cleared automatically. `subdivide` caps quads at `4096`.
8. **Fallback colours and stills:** unresolved `{color.semantic.*}` tokens fall
   back to `#6d5bd8`, `#e0679f`, `#2fb6a3`, `#f6f1e7`, `#f2a65a`, `#5b8def`.
   For `field` stills, adjust `phase` (`0..100`, default `35`) to choose the
   captured moment.
9. **Verify before delivery:** inspect for banding, unwanted CSS wash fallback
   in WebGL modes, seam jumps on capped video loops and clean edges at target
   aspect ratio.
