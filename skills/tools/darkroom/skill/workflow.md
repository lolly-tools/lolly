# Darkroom workflow

`darkroom` renders graded stills, wipe clips, deep float masters (`exr`, `hdr`)
and baked `.cube` LUTs. Default size is `1080 x 1080` (`1` to `8000`).
Declared `render.formats`: `png`, `jpg`, `webp`, `svg`, `penpot`, `webm`,
`mp4`, `gif`, `apng`, `exr`, `hdr`, `tiff`, `pdf`, `avif`. Output spelling is
`jpg` (not `jpeg`). `status` is `"community"` (no manifest
`privacy: "on-device"` field, though pixel grading runs locally in browser
hooks).

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "darkroom",
  "format": "png",
  "width": 1080,
  "height": 1080,
  "inputs": {
    "image": {
      "source": "library",
      "id": "lolly/demo/sample-photo",
      "_unresolved": true
    },
    "filmLook": "teal-orange",
    "presetStrength": 85,
    "exposure": 0.25,
    "contrast": 12,
    "vignette": 22,
    "halation": 18,
    "width": 1080,
    "height": 1080
  }
}
```

Use `"treatment": "duotone"` (or `"tint"`, `"gradient"`, `"split"`) with empty
`treatShadow`/`treatMid`/`treatHighlight` to pull stops from the active design
system palette. Use `"format": "webm"` or `"mp4"` with `"wipe": true` (and
`"splitPreview": false`) for an animated before/after clip.

## 2. Via local CLI

**RESERVED collisions:** `width` and `height` are reserved flags. Bare
`--width=`/`--height=` set export size only; pass `--input.width=` and
`--input.height=` for the tool inputs.

```bash
# Grade a local photo or camera raw file (browser-capable shell):
lolly run darkroom \
  --image=./photo.jpg \
  --filmLook=matte \
  --grain=45 \
  --vignette=28 \
  --width=1080 --height=1080 \
  --input.width=1080 --input.height=1080 \
  --export=jpg \
  --output=./graded.jpg

# Headless .cube LUT bake (pure maths, works without a 2D canvas):
lolly run darkroom \
  --filmLook=chrome \
  --contrast=15 \
  --bakeSize=33 \
  --bakeLut=true \
  --export=png \
  --output=./noop.png
```

Camera raw inputs (`DNG`, `CR2`, `NEF`, `ARW`, `ORF`, `RW2`, uncompressed `RAF`;
`CR3` uses the camera JPEG preview) convert to a raster up to **3840 px** and
the raw file is not retained. `openWith` accepts `png`, `jpg`, `jpeg`, `webp`,
`avif`, `bmp`, `tiff`, `tif`.

## 3. URL-only / small-model recipe

Use only public images and open preset LUTs (uploaded `lutFile` never travels
in links):

- Editable: `/t/darkroom?filmLook=teal-orange&vignette=22&halation=18`
- Starter templates: `/t/darkroom?template=warm-portrait`,
  `/t/darkroom?template=brand-starter`, `/t/darkroom?template=motion-mono`
  (also `motion-clean`, `motion-warm`)

Compact `urlKey` aliases exist for `layers` (`l`), `dehaze` (`dhz`), levels
(`lvc`, `lv0`..`lv19`, `lva`), curves (`cvc`, `cv0`..`cv3`), HSL (`mh0`..`mh7`,
`ms0`..`ms7`, `ml0`..`ml7`), B&W (`bw`, `bw0`..`bw5`, `bwt`, `bwh`, `bws`), and
colour balance (`cbr`, `cb0`..`cb8`, `cbp`). None collide with `RESERVED`.

## 4. Gotchas and verification checklist

1. **Browser-canvas requirement:** still rendering needs a real 2D `<canvas>`.
   Without one, hooks return `"Preview renders in the browser"`. Deep float
   exports (`exr` half/float and Radiance `hdr`) also require `host.codec`.
2. **HDR editing caps:** `editingRange: "hdr"` is capped at **8 megapixels**,
   rejects non-zero `imageFraming.pitch` or `yaw`, disables `splitPreview` and
   `levelsAuto`, rejects live camera frames (`onFrame`), and throws on `svg`,
   `pdf`, `penpot`, `webm`, `mp4` and `psd` during `exportStill`.
3. **LUTs and baking:** `lutFile` accepts `.cube`, `.3dl` and `text/plain` up
   to **16 MiB** (`16777216` bytes), with parser grid caps `129` (`.cube`) and
   `65` (`.3dl`). The 4 CC0 preset LUTs are `slide-standard`, `slide-vivid`,
   `chrome-muted` and `mono-fine`; a fifth CC BY 4.0 S-Log3 cinema preset is
   also listed in `tool.json` (run `lolly describe darkroom` for its exact id
   and credit terms, and do not apply an S-Log3 LUT to Rec.709 footage).
   `bakeLut` and `downloadPresetLut` reset themselves to `false` after firing.
   Spatial texture effects (`grain`, `vignette`, `bloom`, `halation`, `fringe`,
   `sharpen`, `dust`) are excluded from baked `.cube` files.
4. **Adobe XMP presets & PSD/XCF layers:** XMP preset import enforces a **1 MiB**
   XML limit, Camera Raw namespace only, refuses duplicates and legacy Lua
   presets, and reports unmapped controls. Layered PSD export runs via
   `exportFile` (`darkroom-layers.psd`), not `render.formats`, and requires at
   least one readable layer plus `host.layers.writePsd`.
5. **Tone curves & splits:** each tone curve accepts up to **16 points**
   (`maxLength: 200`, formatted `0-0_64-48_255-255`). `splitPreview: true`
   bakes the divider line into raster exports and overrides `wipe`;
   `histogram: true` is screen-only.
6. **Provenance & verification:** `renditionOf` attaches
   `c2pa.color_adjustments` to `image` unless `layers` is set. Inspect output
   format (`jpg`, not `jpeg`), dimensions, warnings, and any `lutNote` or `note`
   chip before delivery.
