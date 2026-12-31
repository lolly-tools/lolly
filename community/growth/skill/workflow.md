# Growth workflow

## 1. Via MCP (`lolly_render`)

Finished radial rosette vector:

```json
{
  "toolId": "growth",
  "format": "svg",
  "inputs": {
    "seedShape": "ring",
    "symmetry": "radial-6",
    "density": 40,
    "steps": 110,
    "weight": 3,
    "seed": 12
  }
}
```

Animated growth movie (requires a browser-tier host with `grown: false`):

```json
{
  "toolId": "growth",
  "format": "mp4",
  "inputs": {
    "seedShape": "burst",
    "density": 46,
    "steps": 300,
    "weight": 2.5,
    "seed": 7,
    "grown": false
  }
}
```

Declared formats (`1200x1200` canvas, `convertPaths: false`, default video
length `6` s): `svg`, `penpot`, `pdf`, `png`, `jpg`, `webp`, `gif`, `webm`,
`mp4`, `avif`, `tiff`, `emf`, `eps`, `dxf`, `webp-anim`.

## 2. Via local CLI

No input id collides with reserved CLI flags, and no `urlKey` aliases exist:

```bash
lolly run growth \
  --seedShape=text \
  --text="GROW" \
  --density=74 \
  --steps=120 \
  --weight=2 \
  --seed=21 \
  --export=svg \
  --output=growth.svg
```

Vector/plotter formats (`svg`, `emf`, `eps`, `dxf`) run directly in Node;
`seedShape: "text"` uses host font outlining (`host.text.fontUrl` and
`host.text.toPath`). Raster, PDF, and animated exports (`png`, `pdf`, `mp4`,
`webm`, `gif`, `webp-anim`) use browser-tier rendering when needed, and
`seedShape: "logo"` requires a DOM canvas to trace pixels.

## 3. URL-only / small-model recipe

`/t/growth?seedShape=line&symmetry=radial-6&density=28&steps=160&weight=3&seed=3&format=svg`

Pass hex colors with URL-encoded `#` (or omit `color1`, `color2`, `color3`, and
`background` to use active design-system tokens). All inputs use their exact
manifest ids.

## 4. Gotchas and verification checklist

1. **Simulation ceilings**: `hooks.js` enforces hard caps of `8,000` nodes,
   `2,400` steps, `400` loops, `60` text characters, and `2,000,000` cumulative
   node-updates. Once the node cap or work cap fills, higher `steps` values stop
   changing the geometry.
2. **Finished vs animated export**: `grown: true` (default) renders finished
   paths in markup and deletes `__lollyFrameRender` so still exports never
   rewind to the bare seed. Motion formats need `grown: false` so the
   deterministic frame clock steps from `0` to `steps`.
3. **Color cycling**: single-loop seeds (`ring` or `line`) with
   `symmetry: "none"` render only `color1`. Add `symmetry` (`mirror`,
   `radial-3`, `radial-6`) or choose `burst`/`text`/`logo` to weave all three
   colors.
4. **Text and logo fallback**: `text` collapses newlines/tabs to spaces, caps
   at `60` chars, and defaults blank values to `"GROW"`. Emoji glyphs in `text`
   call `host.emoji.renderText` and raster logo tracing. `logo` expects a
   dark, opaque silhouette (`alpha > 0.5`, `luma < 0.5`) sampled at `256x256`
   with stride `2`; white logos or DOM-less hosts fall back to a ring and show
   a screen-only note (`data-export-hide`).
5. **Color sanitization**: invalid CSS color strings are replaced by internal
   defaults; pass valid hex or standard CSS color values.
6. **Taper scope**: `taper: true` applies only when `seedShape` is `burst`,
   `text`, or `logo` and there are multiple loops, thinning stroke weight down
   toward a `0.3` floor.
7. **Mirror symmetry**: `mirror` outputs x-flipped path coordinates instead of
   `scale(-1)` so PDF exporters keep exact stroke widths.
8. **Verify output**: inspect the exported SVG/DXF/PDF for pure `<path>`
   geometry, check that text/logo seeds did not silently fall back to a ring,
   and confirm `grown: false` was set for any animated export.
