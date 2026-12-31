# Quote workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "quote-card",
  "format": "png",
  "inputs": {
    "quote": "The best tools disappear, so the work can speak.",
    "phrase": "work can speak.",
    "name": "Maya Lindqvist",
    "role": "Head of Product, Northline Studio",
    "layout": "marker",
    "style": "tinted",
    "ground": "paper",
    "brandLogo": false,
    "motion": "none"
  }
}
```

Supported formats: `png`, `jpg`, `webp`, `svg`, `penpot`, `pdf`, `pdf-cmyk`,
`cmyk-tiff`, `pptx`, `html`, `md`, `txt`, `avif`, `tiff`, `mp4`, `webm`, `gif`,
`apng`, `webp-anim`. Export `md` outputs a Markdown blockquote with `phrase`
wrapped in `**bold**` and optional attribution/source/link lines. Default
canvas is 1600x1200 (`followsCanvasSize: true`).

## 2. Via local CLI

```bash
lolly run quote-card \
  --quote="Make the simplest thing that refuses to feel cheap." \
  --name="Clara Lind" \
  --role="Creative Director" \
  --layout=glyph \
  --style=editorial \
  --ground=ink \
  --width=1080 \
  --height=1350 \
  --export=png \
  --output=quote.png
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
Because `quote-card` has no `size` or `orientation` input, set custom aspect
ratios with `--width=` and `--height=`.

## 3. URL-only / small-model recipe

Editable link:

`/t/quote-card?quote=Less+noise.+Stronger+signal.&phrase=Stronger+signal.&name=Tomas+Rivera&role=Design+Systems+Lead&layout=type&style=contrast&ground=lead`

`quote-card` declares no short `urlKey` aliases; use full input IDs. Keep
private quotes and internal sources out of URL query strings.

## 4. Gotchas and verification checklist

1. **Exact spelling and enum names**: use `centred` (not `centered`), `ground`
   values `lead`, `ink`, or `paper` (not `surface` or `tint`), and `style`
   including `swiss` (not `framed`).
2. **Type scaling differs by layout**: `beside` and `centred` never grow above
   their base size (they only shrink to fit). The other layouts auto-grow to
   fill the frame (`type` 4.5x, `glyph` 3x, `pull` 3x, `citation` 2.4x,
   `portrait` 2.4x, `marker` 2.2x).
3. **Citation fields**: set `layout: "citation"` to join `name`, `role`,
   `source`, `publication`, and `date` as a single scholarly reference line.
   Empty fields leave no trailing separators; `url` strips `http(s)://`,
   `www.`, and trailing slashes.
4. **Backdrop photo contrast**: `backdrop` accepts raster images with
   `backdropFraming` (`zoom`, `x`, `y`, `rotate`, `pitch`, `yaw`). `behind`
   selects `block` (corner panel), `fade` (gradient), or `wash` (full-frame
   overlay auto-sized up to 0.94 alpha for >= 4.5:1 contrast over `#000`/`#fff`).
5. **Headshot fit**: `headshot` uses `contain` on `beside` and `cover` on other
   layouts, adjusted via `headshotFraming` (`zoom`, `x`, `y`, `rotate`).
6. **Motion edge cases**: `word` and `line` skip splitting on mixed RTL/LTR
   strings to preserve reading order, falling back to block fade. `sweep`
   animates only when `layout: "marker"` and `phrase` matches text inside
   `quote`. Still exports always show the resting finished pose.
7. **Sample defaults**: clear `role: ""` when attributing a quote without a job
   title, and inspect long CJK or URL wrapping on narrow canvases.
