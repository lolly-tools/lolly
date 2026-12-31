# Asset Export workflow

`asset-export` renders an asset (`src`) inside a `{{width}} x {{height}}` SVG
frame (`1` to `8000`, default `1000 x 1000`) with `fit` (`contain` or `cover`),
`background` (default `{color.semantic.surface}`) and `transparentBg` (default
`false`). Declared formats: `svg`, `penpot`, `png`, `jpg`, `webp`, `pdf`,
`pdf-cmyk`, `cmyk-tiff`, `ico`, `zip`, `avif`, `tiff`, `eps`, `dxf`, `emf`.

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "asset-export",
  "format": "png",
  "width": 1600,
  "height": 600,
  "inputs": {
    "src": {
      "source": "library",
      "id": "lolly/demo/lolly-spin",
      "_unresolved": true
    },
    "fit": "contain",
    "width": 1600,
    "height": 600,
    "transparentBg": false
  }
}
```

Use `"format": "svg"` or `"format": "pdf"` to keep vector assets as vectors.
Pass a public Lolly tool embed URL as `src` to convert that tool's output.

## 2. Via local CLI

**RESERVED collisions:** both `width` and `height` are reserved URL/CLI flags.
Bare `--width=` and `--height=` set the **export** canvas size; use
`--input.width=` and `--input.height=` for the tool's own SVG `viewBox` inputs.
In `lolly batch` CSV files, add `input.width` and `input.height` columns
explicitly (the starter template omits reserved-name inputs).

```bash
# Catalog asset to vector SVG:
lolly asset-export --src=lolly/demo/lolly-spin --export=svg --output=./asset.svg

# Custom aspect ratio (set both export size and input viewBox):
lolly asset-export --src=./logo.svg --fit=contain --width=1600 --height=600 --input.width=1600 --input.height=600 --transparentBg=true --export=png --output=./banner.png

# Render a public Lolly tool URL to SVG:
lolly asset-export --src='https://lolly.tools/tool/qr-code.svg?url=https%3A%2F%2Fexample.org' --output=./qr.svg
```

## 3. URL-only / small-model recipe

Only use public catalog assets or public non-sensitive tool links:

- Editable: `/t/asset-export?src=lolly%2Fdemo%2Flolly-spin&fit=contain&width=1600&height=600`
- Direct PNG: `/tool/asset-export.png?src=lolly%2Fdemo%2Flolly-spin&fit=contain&width=1600&height=600`

In URL mode, `width` and `height` control the reserved export size rather than
the tool's own `width`/`height` inputs.

## 4. Privacy, gotchas and verification checklist

1. **Not an on-device file utility:** `asset-export` has no `privacy: "on-device"`
   flag and no `exportFile` hook. Never place secrets, passwords or private data
   in `src` tool URLs or public `/tool/asset-export.*` query strings.
2. **Browser-free (`resvg`) limits:** per `browser-free.json`, animated SVGs,
   SVGs with transparency-fading gradients, WebP images (resvg does not decode
   WebP and would draw blank) and rasters shrunk below 1/2 of their native size
   escalate from `resvg` to the browser tier.
3. **Interactive auto-fit only:** an inline `<script>` snaps the web canvas
   export width/height when swapping assets after initial load (ignoring
   non-`px` units). Off-screen exports never run that snap.
4. **Background bleed:** when `transparentBg` is `false`, an oversized rect
   fills letterboxed margins around the `viewBox`. Turn on `transparentBg: true`
   for PNG/SVG/WebP transparency.
5. **Provenance:** `renditionOf` declares `input: "src"` and
   `action: "c2pa.converted"` so credentials record source conversion.
6. **Verify before delivery:** confirm output format, pixel dimensions, crop
   framing (`contain` vs `cover`), transparency, and vector sharpness on SVG/PDF.
