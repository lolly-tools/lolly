# Print Sheet workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `print-sheet` when checking sheet dimensions
or cut-mark options. Pass `cells` as `{ "art": { "id": "..." } }` objects.

```json
{
  "toolId": "print-sheet",
  "format": "pdf",
  "inputs": {
    "sheet": "a4",
    "fill": "repeat",
    "pages": 1,
    "rows": 3,
    "cols": 3,
    "gap": 6,
    "margin": 12,
    "ticks": true,
    "tickShape": "round-rect",
    "markStyle": "dashed",
    "showSlug": true,
    "cells": [
      {
        "art": {
          "id": "https://lolly.tools/tool/qr-code.svg?url=https%3A%2F%2Flolly.tools"
        }
      }
    ]
  }
}
```

For a proof sheet of distinct designs, set `"fill": "once"` and omit `pages`
(`pages` is hidden when `fill` is `"once"`).

Declared formats: `pdf`, `pdf-cmyk`, `svg`, `penpot`, `png`, `cmyk-tiff`.

## 2. Via local CLI

Pass `--input.pages=` and `--input.rows=` on the CLI because both names sit in
CLI `VALUE_FLAGS`. Neither name is in URL `RESERVED`, so URLs use `pages=` and
`rows=` directly.

```bash
lolly run print-sheet \
  --sheet=a4 \
  --fill=repeat \
  --input.pages=2 \
  --input.rows=3 \
  --cols=3 \
  --gap=6 \
  --margin=12 \
  --ticks=true \
  --tickShape=rect \
  --markStyle=crosshair \
  --showSlug=true \
  --cells='[{"art":{"id":"https://lolly.tools/tool/qr-code.svg?url=https%3A%2F%2Flolly.tools"}}]' \
  --export=pdf \
  --output=qr-sheet.pdf
```

For press stock sizes, choose `a4` (`210 x 297 mm`), `a4l` (`297 x 210 mm`),
`letter` (`215.9 x 279.4 mm`), or `a3` (`297 x 420 mm`).

## 3. URL-only / small-model recipe

Editable sheet setup link (attach or drop artwork in the browser UI, or pass a
short `cells` block through MCP or CLI):

`/t/print-sheet?sheet=a4&fill=repeat&pages=1&rows=3&cols=3&gap=6&margin=12&ticks=true&tickShape=round-rect&markStyle=dashed&showSlug=true`

Leave sensitive artwork or private tool URLs out of public share links.

## 4. Gotchas and verification checklist

1. **Grid cap favors columns:** `rows * cols` is capped at `40` cells per
   sheet. When a request exceeds `40`, `hooks.js` clamps `rows` down to
   `Math.floor(40 / cols)` and records the change in the `note` extra.
2. **Page cap applies only to `repeat`:** `pages` is clamped to `1..20` in
   `repeat` mode (at most `40 * 20 = 800` placed cells). Live tool links pay
   one `host.compose.renderUrl` call per cell, so large link-filled runs take
   longer. In `once` mode, `pageCount` derives from `Math.ceil(K / perSheet)`.
3. **Automatic gap and margin trimming:** Every cell keeps at least `6 mm` on
   each axis. `hooks.js` trims `gap` first, then `margin`, using the tighter
   axis for the whole sheet.
4. **Margin thresholds for marks:**
   - Corner `ticks` require `tickLen >= 1.4 mm` (about `margin >= 2 mm`).
   - `markStyle: "crosshair"` renders only when `ticks` is `true` and
     `margin >= 4 mm`.
   - `showSlug: true` requires `margin >= 5 mm`.
   - `tickShape: "round-rect"`, `markStyle: "frame"`, and
     `markStyle: "dashed"` still draw cell outlines even when `ticks` is
     `false`.
5. **Compose dependency for tool links:** Asset IDs and uploads render on all
   shells; pasted Lolly tool URLs need `host.compose.renderUrl`. Without that
   bridge method, linked cells render empty while the grid still appears.
6. **Verify before delivery:** Check `pageCount`, `rowsOut`, `colsOut`, and
   `note` extras, confirm PDF page dimensions match the chosen stock at true
   scale (`convertPaths: false`, white stock background), and check that desktop
   printers get at least `5 mm` margin.
