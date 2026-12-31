# Prompt Card workflow

## 1. Via MCP (`lolly_render`)

High-contrast OCR prompt card (`png` uses browser layout for exact column
fitting):

```json
{
  "toolId": "prompt-card",
  "format": "png",
  "inputs": {
    "text": "Extract every invoice field into valid JSON.\n\nReturn null for missing values. Do not guess.",
    "cardStyle": "high-contrast",
    "columns": "2",
    "fontFamily": "mono",
    "cardTitle": "STRICT EXTRACT",
    "keepLines": true,
    "lineHeight": 1.32,
    "paraGap": 1,
    "padding": 36,
    "width": 1024,
    "height": 768
  }
}
```

Declared formats (`1024x1024` default, `transparentBg: false`,
`units: false`): `png`, `webp`, `jpg`, `avif`, `svg`, `penpot`, `pdf`.

## 2. Via local CLI

`width` and `height` (`group: "export"`) collide with reserved CLI flags. Pass
`--input.width=` and `--input.height=` for the tool's internal page-geometry
and token-estimate inputs, and match `--width=` / `--height=` for the exported
file:

```bash
lolly run prompt-card \
  --text="$(cat prompt.md)" \
  --cardStyle=terminal \
  --fontFamily=mono \
  --cardTitle="system-prompt.md" \
  --columns=auto \
  --padding=36 \
  --lineHeight=1.4 \
  --input.width=1120 \
  --input.height=800 \
  --width=1120 \
  --height=800 \
  --export=png \
  --output=prompt-card.png
```

Prefer raster or PDF export (browser tier) when relying on `columns: "auto"`
and tight fit; DOM-less SVG skips the browser binary-search refinement.

## 3. URL-only / small-model recipe

`/t/prompt-card?cardStyle=clean&columns=2&fontFamily=mono&keepLines=true&padding=32&lineHeight=1.35&paraGap=1&w=1024&h=1024&text=Summarise+this+thread+in+three+bullets.`

All non-geometry inputs use their exact manifest ids (no `urlKey` aliases).
For large prompts exceeding URL length limits, use MCP or CLI with `--text=`.

## 4. Gotchas and verification checklist

1. **Colliding flags**: `width` and `height` are `group: "export"` inputs and
   collide with reserved `width`/`height`. On the CLI, pass `--input.width=`
   and `--input.height=` alongside matching `--width=` / `--height=` so the
   internal token readout matches the exported image.
2. **Sample default text**: omitting `text` renders the built-in release-notes
   prompt. Always supply your own `text`.
3. **Browser vs DOM-less layout**: `hooks.js` computes an arithmetic estimate
   (`PACK = 0.82`, advance `0.6` mono / `0.52` sans) and sets `initialColumns`
   to `1` when `columns` is `"auto"`. Only the browser template script runs the
   8-step binary search across columns `1`-`4` against real layout metrics.
4. **Silent clipping at floor**: type size clamps to `6`-`44` export px. If
   text still overflows at `6 px`, the screen-only readout (`data-export-hide`)
   says `clipped at 6 px - too much text`, while the exported image silently
   clips overflow. Shorten text, lower `paraGap`/`lineHeight`/`padding`, set
   `keepLines: false`, or enlarge the page.
5. **Token-cost heuristic**: the readout estimates image tokens as
   `ceil((width * height) / 750)` and text tokens as `ceil(chars / 4)`
   (roughly `5,330`-`5,880` chars break-even at `1024x1024`). That guide
   reflects a 750 px/token tiling heuristic; other vision providers tile
   differently.
6. **Terminal header**: `cardStyle: "terminal"` always displays the header
   bar and window dots even when `cardTitle` is blank; other styles show the
   header only when `cardTitle` is non-empty.
7. **Padding clamp and file drops**: `padding` clamps to keep at least a
   `32 px` text strip. In the web UI, drag-and-drop accepts text/code files up
   to `2 MB`.
8. **Verify visually**: inspect the bottom/last column of the exported image
   to confirm the final line of `text` is present and readable, and confirm no
   `data-export-hide` stats overlay leaked into the output.
