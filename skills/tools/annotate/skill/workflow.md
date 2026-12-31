# Annotate workflow

`annotate` (`1.1.3`, `privacy: "on-device"`, `isolate: true`, `render.export:
false`) composites percentage-based SVG marks over a user-supplied image inside
`exportFile`. Accepted `source` types: `image/jpeg`, `image/png`, `image/webp`,
`image/gif`, `image/svg+xml` (max `50` MiB / `52428800` bytes).

## 1. Via MCP (`lolly_transform`, not `lolly_render`)

`annotate` declares a single `file` input (`source`) and `hooks.exportFile`, so
call `lolly_transform` rather than `lolly_render`:

```json
{
  "toolId": "annotate",
  "file": {
    "base64": "<base64-png>",
    "name": "screen.png",
    "mime": "image/png"
  },
  "inputs": {
    "accent": "#d9480f",
    "strokeWidth": 4,
    "annotStyle": "solid",
    "annotations": [
      { "kind": "box", "x": 46, "y": 22, "w": 30, "h": 27 },
      { "kind": "arrow", "x": 22, "y": 78, "w": 22, "h": -22 },
      { "kind": "callout", "x": 8, "y": 80, "w": 34, "h": 13, "text": "Moved here" }
    ]
  }
}
```

Use a local MCP server or local CLI for confidential screenshots; hosted MCP
servers receive uploaded bytes in memory for the call.

## 2. Via local CLI

No input id or `urlKey` (`an`) in `annotate` collides with `RESERVED` flags.
Always pass the picture via `--source=<path>` (never `--file=`) and never pass
`--export=`.

```bash
# Annotate a local screenshot with numbered step pins and a box:
lolly annotate --source=./screen.png \
  --accent=#2563eb --strokeWidth=4 --annotStyle=solid \
  --annotations='[{"kind":"pin","x":11,"y":21,"text":"Pick a template"},{"kind":"box","x":46,"y":24,"w":30,"h":26}]' \
  --output=./screen-annotated.png

# Sketchy arrow + callout style (negative h points upward):
lolly annotate --source=./shot.jpg \
  --accent=#d9480f --strokeWidth=5 --annotStyle=sketchy \
  --annotations='[{"kind":"arrow","x":22,"y":78,"w":22,"h":-22},{"kind":"callout","x":8,"y":80,"w":34,"h":13,"text":"Check this value"}]' \
  --output=./shot-annotated.jpg
```

Default output filename is `<stem>-annotated.<ext>`.

## 3. URL-only / small-model recipe

Share links carry **marks and style only, never local picture bytes** (`an` is
the `urlKey` for `annotations`):

`/t/annotate?annotStyle=solid&accent=%23d9480f&strokeWidth=4`

For repeatable mark templates, send a `/t/annotate` link (with `annotations`
rows via the UI or encoded `an` query state) so the person drops their own
image locally and clicks Download.

## 4. Gotchas and verification checklist

1. **Manifest formats vs `exportFile` output:** `tool.json` lists `png`,
   `jpg`, `webp`, `avif`, `tiff`, yet `exportFile` outputs only the source
   MIME when JPEG (`image/jpeg`, `q=0.92`, `.jpg`), PNG (`image/png`, `.png`)
   or WebP (`image/webp`, `q=1`, `.webp`), and falls back to PNG for GIF, SVG
   or unsupported encoder targets. Animated GIFs flatten to their first frame.
2. **PDF is unsupported:** `annotate` refuses PDF workflows. Export a PDF page
   to PNG/JPEG first, or use `redact` for PDF page rebuilds.
3. **No picture vs zero marks:** without `source`, the canvas shows a
   `1600x1000` placeholder mock window for previews, whereas `exportFile`
   throws `"Choose a picture first."` On the web UI, zero drawn marks disables
   download; via `exportFile` directly, zero marks still re-encodes the image.
4. **Mark geometry rules:** six kinds (`arrow`, `box`, `pin`, `callout`,
   `highlight`, `spotlight`). Coordinates are percentages (`x`/`y`: `-20..120`,
   `w`/`h`: `-120..120`). `arrow` keeps signed `w`/`h` as tail-to-point run;
   box-like marks fold negative extents back into positive bounds. `pin` zeroes
   `w`/`h` and auto-numbers sequentially (`1, 2, 3...`). `text` applies only to
   `callout` and `pin`. Unrecognised `kind` rows draw nothing yet remain in
   the array.
5. **Style and colour details:** `accent` accepts strict `#rgb`/`#rrggbb` only
   (fallback `#2563eb`). Callout/pin ink picks `#14161a` when relative
   luminance exceeds `0.42`, else `#ffffff`. `annotStyle: "sketchy"` uses a
   deterministic wobble and intentionally leaves `highlight` bars straight.
6. **Canvas requirement:** `exportFile` checks `host.raster.canRaster()`. If
   absent, it throws `"Annotating a picture needs a browser canvas. Open this
   tool in the Lolly web app."`
7. **On-device OCR (`ocr` input):** `ocr` is a hidden internal input written by
   the canvas `Snap to text` button when `host.ocr.isAvailable()` is true (max
   edge `2000` px; `"off"` cancels). Anchors are clickable suggestions only and
   are never auto-added as marks. Do not set `ocr` manually in automation.
8. **Font embedding & privacy:** exports embed design-system text weights
   `500`, `600`, `700` when `host.text.fontUrl` is available, and draw pin
   caption halos with two stacked `<text>` elements for Skia parity. No
   watermark or Content Credential is added.
9. **Verify before delivery:** confirm exit code `0`, verify pin numbering and
   callout wrapping (words shrink to fit the dragged box), check that no
   sensitive content relies on visual marks instead of `redact`, and inspect
   the exported picture at native resolution.
