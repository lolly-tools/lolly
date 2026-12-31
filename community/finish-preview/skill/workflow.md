# Finishes workflow

`finish-preview` takes raster artwork (`image`, upload allowed) and emits a
single `<svg>` wrapping the finish preview or the hard-edged spot plate.
Default size is `1000 x 1000` (`1` to `8000`). Declared `render.formats`:
`svg`, `penpot`, `pdf`, `pdf-cmyk`, `png`, `jpg`, `webp`, `avif`, `tiff`,
`cmyk-tiff`, `gif`, `apng`, `webp-anim`, `webm`, `mp4`. Output spelling is
`jpg` (not `jpeg`).

## 1. Via MCP (`lolly_render`)

Render a gold foil presentation preview:

```json
{
  "toolId": "finish-preview",
  "format": "png",
  "width": 1000,
  "height": 1000,
  "inputs": {
    "image": {
      "source": "library",
      "id": "lolly/demo/lolly-spin",
      "_unresolved": true
    },
    "finish": "foil-gold",
    "maskSource": "light",
    "threshold": 62,
    "strength": 80,
    "sheen": false,
    "plateView": false,
    "width": 1000,
    "height": 1000
  }
}
```

Call a second time with `"plateView": true` and `"format": "cmyk-tiff"` (or
`"pdf"`/`"svg"`/`"png"`) to export the printer-ready finish plate.

## 2. Via local CLI

**RESERVED collisions:** `width` and `height` are reserved flags. Bare
`--width=`/`--height=` set export size only; pass `--input.width=` and
`--input.height=` so the SVG `viewBox` matches the export canvas.

```bash
# Presentation preview (browser-capable shell):
lolly run finish-preview \
  --image=./artwork.png \
  --finish=spot-uv-gloss \
  --maskSource=light \
  --threshold=62 \
  --sheen=false \
  --width=1200 --height=800 \
  --input.width=1200 --input.height=800 \
  --export=png \
  --output=./finish-preview.png

# Printer spot plate (CMYK TIFF):
lolly run finish-preview \
  --image=./artwork.png \
  --finish=spot-uv-gloss \
  --maskSource=light \
  --threshold=62 \
  --plateView=true \
  --width=1200 --height=800 \
  --input.width=1200 --input.height=800 \
  --export=cmyk-tiff \
  --output=./finish-plate.tif
```

## 3. URL-only / small-model recipe

Use only public images (never private artwork in shareable URLs):

- Preview: `/t/finish-preview?finish=foil-gold&maskSource=light&threshold=62&plateView=false`
- Plate view: `/t/finish-preview?finish=spot-uv-gloss&maskSource=light&threshold=62&plateView=true`

In URL mode, bare `width` and `height` set reserved export dimensions rather
than the tool's `width`/`height` inputs.

## 4. Gotchas and verification checklist

1. **Preview vs spot plate:** never send the shiny preview to a print house.
   Set `plateView: true` for the hard-thresholded 1-bit plate (`#000000` on
   `#ffffff`, `image-rendering: pixelated`/`crisp-edges`). The overprint label
   lives in a strippable `#fp-plate-annotation` group with solid `#000000`
   text and no white knockout halo.
2. **PDF and CMYK limits:** preview `pdf` rasterizes SVG filters, gradients
   and masks into one image at ~150 dpi (capped at 2000 px), and preview
   `pdf-cmyk` leaves that image XObject in DeviceRGB (only marks are
   DeviceCMYK). Plate view has no filter or gradient so PDF preserves the plate
   image cleanly; use `cmyk-tiff` for a true all-pixel CMYK plate deliverable.
   Vector CAD/print formats (`emf`, `eps`, `eps-cmyk`, `dxf`) are excluded on
   purpose because SVG-to-IR drops filters, masks and gradients.
3. **Finish & mask semantics:** `finish` accepts `foil-gold`, `foil-silver`,
   `foil-holographic`, `spot-uv-gloss`, `emboss`, `deboss` and
   `soft-touch-matte`. `maskSource` accepts `whole`, `light`, `dark` and
   `colour` (uses `maskColor`, default `{color.semantic.primary}`). Masks are
   computed per-pixel in OKLab and capped at **2048 px** long edge. `strength`
   and `softness` alter preview only.
4. **Sheen & stills:** `sheen` sweeps only `foil-*` and `spot-uv-gloss`, stops
   under reduced-motion preference, and `beforeExport`/`afterExport` pin SMIL
   sweep deterministically during export so stills never catch a mid-sweep
   frame.
5. **Browser canvas & auto-fit:** pixel decoding needs a real 2D `<canvas>`
   (headless jsdom without one emits a placeholder card). The inline auto-fit
   `<script>` runs only on the interactive web canvas for `px` units (cap
   `8000`), never during off-screen export.
6. **Verify before delivery:** confirm `plateView` matches the requested stage
   (preview vs deliverable), check `fit` (`contain` vs `cover`), inspect mask
   edges at `threshold`, and verify `cmyk-tiff` when the printer requests CMYK.
