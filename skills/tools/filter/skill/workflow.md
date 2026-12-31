# Filter workflow

`filter` runs ten photo effects through one manifest (`effect` default:
`halftone`). Top-level `render.formats`: `svg`, `penpot`, `pdf`, `pdf-cmyk`,
`emf`, `png`, `jpg`, `webp`, `avif`, `tiff`, `cmyk-tiff`, `gif`, `apng`,
`webp-anim`, `webm`, `mp4`, `txt`, `md`. Output spelling is `jpg` (not `jpeg`).

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "filter",
  "format": "svg",
  "width": 1080,
  "height": 1080,
  "inputs": {
    "effect": "halftone",
    "image": {
      "source": "library",
      "id": "lolly/demo/sample-photo",
      "_unresolved": true
    },
    "ht_gridSize": 24,
    "ht_shape": "circle",
    "ht_transparentBg": true,
    "width": 1080,
    "height": 1080
  }
}
```

For raw ASCII text output, set `"effect": "ascii"` and `"format": "txt"` or
`"md"` (fenced code block).

## 2. Via local CLI

**RESERVED collisions:** `width` and `height` are reserved flags. Bare
`--width=`/`--height=` set export dimensions only; pass `--input.width=` and
`--input.height=` so the SVG `viewBox` matches (note that the manifest inputs
default to `1000 x 1000` while `render.width`/`render.height` are `1080 x 1080`).

```bash
# Vector halftone SVG:
lolly run filter \
  --effect=halftone \
  --image=./photo.jpg \
  --ht_shape=circle \
  --width=1080 --height=1080 \
  --input.width=1080 --input.height=1080 \
  --export=svg \
  --output=./halftone.svg

# Plain ASCII text file:
lolly run filter \
  --effect=ascii \
  --image=./photo.jpg \
  --as_ramp=classic \
  --as_cellSize=12 \
  --export=txt \
  --output=./ascii.txt
```

`openWith` accepts `png`, `jpg`, `jpeg`, `webp`, `avif`, `gif`, `svg` and `bmp`.

## 3. URL-only / small-model recipe

Use only public images or built-in templates:

- Editable: `/t/filter?effect=dither&dpal=handheld4&dalg=floyd`
- Templates: `/t/filter?template=brand-duotone`, `brand-starter`,
  `colour-scanlines`, `poster-steps`, `signal-glitch`, `stained-cells`,
  `type-only`

Short `urlKey` aliases exist for `dither` (`dalg`, `ddf`, `dsp`, `dst`, `dsc`,
`dps`, `dpal`, `dcc`, `dfit`), `ascii` (`arp`, `acs`, `afw`, `ath`, `acm`,
`afg`, `abg`, `ainv`, `afit`) and `glitch` (`gst`, `gsd`, `gsb`, `gor`, `gog`,
`gob`, `gba`, `gbs`, `gse`, `gfit`). None collide with `RESERVED`.

## 4. Gotchas and verification checklist

1. **Per-effect format matrix:** check `lolly describe filter` before choosing
   an export format. `txt`/`md` only work on `ascii`. `emf` is listed on
   `halftone`, `dither` and `ascii`. `pdf-cmyk` is listed on `halftone`,
   `imperfections`, `dither` and `ascii`. `cmyk-tiff` and `webp-anim` are
   listed on `imperfections`. `jpg` is listed on `posterize`, `voronoi`,
   `duotone`, `pixel-stretch`, `imperfections` and `glitch`.
2. **Vector vs raster effects and caps:**
   - Vector: `halftone` (`MAX_CELLS = 26000`), `scanline` (`100000`),
     `posterize` (`410000`), `voronoi` (`LIVE_MAX_CELLS = 900`), `dither`
     (`120000`), `ascii` (`6000`).
   - Raster: `duotone`, `pixel-stretch`, `imperfections` (Misprint), `glitch`
     (working canvas capped at `1600 px` still, `1024 px` live, `24` animation
     steps in motion exports).
3. **Large-node bitmap freeze:** still raster exports freeze vector bases
   above `8000` nodes to a bitmap so `dom-to-image` does not stall; SVG, PDF
   and EMF stay vector. `ascii` stays under `6000` glyphs so font resolution
   never freezes.
4. **Browser canvas & privacy note:** pixel effects require a real 2D
   `<canvas>` (headless shells without one emit a placeholder card). The
   manifest carries tag `"on-device"` rather than a top-level `privacy` field,
   though pixel work runs locally in the browser.
5. **Overlays & live mode:** `noFilter: true` passes the raw photo/camera feed
   through for `showLogo` or `lowerThird`; adding `ovClear: true` drops the
   picture completely. `liveRes` (`480`..`1920`, default `960`) affects live
   camera mode only.
6. **Provenance & verification:** `renditionOf` attaches `c2pa.filtered` to
   `image`. Confirm `effect` matches the requested prefix (`ht_`, `sc_`, `pz_`,
   `vo_`, `du_`, `px_`, `im_`, `di_`, `as_`, `gl_`), verify dimensions, and
   inspect transparency or ASCII line wrapping before delivery.
