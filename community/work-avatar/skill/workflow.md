# Work Avatar workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "work-avatar",
  "format": "png",
  "inputs": {
    "text": "#OPEN SOURCE ADVOCATE",
    "ringStyle": "arc",
    "ringWidth": 20,
    "ringGradient": true,
    "ringSpread": 55,
    "ringFade": 12,
    "treatment": "none",
    "textSide": "inside",
    "textAnchor": "start",
    "textPosition": 10,
    "margin": 3
  }
}
```

Declared formats (`1200x1200` canvas): `png`, `jpg`, `webp`, `avif`, `svg`,
`pdf`.

## 2. Via local CLI

```bash
lolly run work-avatar \
  --photo=./headshot.jpg \
  --input.text="#SPEAKER" \
  --ringStyle=full \
  --ringGradient=false \
  --textSide=outside \
  --textAnchor=middle \
  --textPosition=50 \
  --treatment=mono \
  --margin=3 \
  --export=png \
  --output=avatar.png
```

Pass `--input.text=` on the CLI because `text` is a CLI `VALUE_FLAGS` entry
(bare `--text` without a value fails argument parsing). No `work-avatar` input
ID appears in URL-mode `RESERVED`, and there are no `urlKey` aliases.

## 3. URL-only / small-model recipe

Plain links cannot embed local headshots, so use them as campaign templates
that teammates open and drop their own photo onto:

`/t/work-avatar?ringStyle=half&treatment=mono&text=%23OPEN+SOURCE&textAnchor=middle&textPosition=50`

For a badge pill arc at the bottom:

`/t/work-avatar?ringStyle=pill&ringFade=0&ringGradient=false&text=%23SPEAKER&textAnchor=middle&textPosition=50&textSize=66`

## 4. Gotchas and verification checklist

1. **Social upload transparency**: LinkedIn flattens alpha transparency on
   upload. Keep `transparentBg` off (a shell-synthesized toggle from
   `render.transparentBg: true`) and pick a solid `bgColor` for profile photos.
   Tell the user to keep LinkedIn's crop at full size.
2. **Photo missing or cut-out**: omitting `photo` draws a grey placeholder
   silhouette. For background-removed headshots, `photoBackdrop` (`solid`,
   `glow`, `none`) controls the inner disc behind the subject.
3. **Framing limits**: `imageFraming` provides `zoom` (`100`-`400`), `x`/`y`
   (`0`-`100`), and `rotate` (`-180`-`180`). There is no `pitch` or `yaw` field.
4. **Ring geometry and fade**: `arc` (270°), `half` (180°), `full` (360°),
   `double`, `dashed`, and `pill` (140°) draw distinct rings; `none` hides
   ring text as well. `ringFade` applies only to `arc` and `half` (ignored by
   `full`, `double`, `dashed`, and `pill`).
5. **Ring text outlining**: `text` is trimmed to 60 characters and uppercased
   when `uppercase: true`. Long text shrinks once to fit the arc. Hearts
   (`♥`, `❤`, `♡`, `❣`, `❥`) are drawn as vector paths; other emoji or missing
   glyphs switch to live `<textPath>` (missing glyphs surface `waWarning` and
   require the font at view time).
6. **Vector layers in PDF**: the ring and text live in separate `<svg>` layers
   so the fade mask on open rings does not rasterize vector text in PDF export.
7. **Verify visually**: inspect `textSide` (`inside` bottom vs `outside` top),
   `textColor` contrast against `ringColor`/`ringColor2`, face crop centering,
   and `margin` clearance inside a circular mask.
