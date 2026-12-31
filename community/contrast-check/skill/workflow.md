# Contrast workflow

`contrast-check` (`1.2.1`, `isolate: true`) renders a `1600x1000` pair sheet
or a dynamically sized palette matrix. Declared formats: `svg`, `penpot`, `png`,
`pdf`, `csv`, `json`, `jpg`, `webp`, `avif`.

## 1. Via MCP (`lolly_render`)

Check one text/background pair as JSON data or as a PNG sheet:

```json
{
  "toolId": "contrast-check",
  "format": "json",
  "inputs": {
    "color": "#9aa3ab",
    "background": "#ffffff",
    "mode": "pair",
    "textSize": "normal",
    "sample": "Readable at every size"
  }
}
```

For a whole-palette matrix using APCA Lc:

```json
{
  "toolId": "contrast-check",
  "format": "png",
  "inputs": {
    "mode": "palette",
    "metric": "apca"
  }
}
```

Notice `metric` has `showIf: { "mode": "palette" }` and `textSize` has
`showIf: { "metric": "wcag" }`. `sample` appears only in `pair` mode.

## 2. Via local CLI

No input id in `contrast-check` collides with `RESERVED` CLI flags, so pass
inputs directly.

```bash
# Single pair check to PNG (browser tier):
lolly contrast-check --color=#14171a --background=#f7f7f5 --mode=pair --textSize=normal --sample="Readable at every size" --export=png --output=./contrast.png

# Large text check (AA 3:1, AAA 4.5:1) as structured JSON:
lolly contrast-check --color=#7a5b3a --background=#f4ece0 --textSize=large --export=json --output=./contrast.json

# Whole active design system palette as CSV:
lolly contrast-check --mode=palette --metric=wcag --export=csv --output=./palette-contrast.csv

# JPEG uses --export=jpg, never jpeg:
lolly contrast-check --color=#14171a --background=#ffffff --export=jpg --output=./contrast.jpg
```

## 3. URL-only / small-model recipe

All six inputs are URL-friendly and carry no `urlKey` aliases:

- Editable pair sheet:
  `/t/contrast-check?color=%2314171a&background=%23f7f7f5&mode=pair&textSize=normal&sample=Readable%20at%20every%20size`
- Direct JSON report:
  `/tool/contrast-check.json?color=%239aa3ab&background=%23ffffff&mode=pair&textSize=normal`
- Palette APCA matrix SVG:
  `/tool/contrast-check.svg?mode=palette&metric=apca`

Encode `#` as `%23` in query strings.

## 4. Gotchas and verification checklist

1. **Strict hex parsing:** `_hex()` accepts `#rgb` or `#rrggbb` only. An
   8-digit hex value, CSS colour name or unresolved design-token alias falls
   back to `#111827` (text) or `#ffffff` (background).
2. **Browser tier:** `browser-free.json` records `verdict: "browser"`. Default
   pair mode matches `resvg`, while palette APCA grounds, non-Latin/emoji
   fallback glyphs and long large-text rows require headless Chromium or the web
   shell.
3. **Sample text truncation:** in `pair` mode, `sample` is clipped to `26`,
   `52` and `90` characters across the three preview lines (`sampleShort`,
   `sampleMid`, `sample`). Blank input defaults to
   `The quick brown fox jumps over the lazy dog.`
4. **Palette sizing and deduplication:** identical hex swatches from
   `host.tokens.colors()` are merged. Sheet dimensions grow to
   `Math.max(980, 250 + n * 108 + 40)` by `232 + n * 60 + 40`. On a brand with
   zero colour tokens, `palette` mode displays a single pair and a sheet note.
5. **APCA limits:** APCA has no size-free pass/fail verdict. In `palette` mode,
   usable pairs show Lc inside a row-tinted pill and only pairs below `Lc 30`
   get a red cross. On shells without `host.color.apca`, Lc is omitted (`Lc not
   available` in pair mode, placeholder dash in palette mode).
6. **Nearest AA fix:** the suggestion searches linearly toward `#000000` and
   `#ffffff` (16 binary-search steps) for `4.5:1` (normal) or `3.0:1` (large).
   It appears only when the tested pair fails AA and a pole clears the target.
7. **CSV and JSON contents:** `csv` exports `fg,bg,ratio,level,lc,band` for the
   palette matrix cells in `palette` mode, or the five vision rows (`normal`,
   `protan`, `deutan`, `tritan`, `grey`) in `pair` mode. `json` returns
   `{ mode, metric, textSize, pair, suggestion, checks, pairs }`.
8. **Verify before delivery:** check ratio vs `textSize` (`4.5:1`/`7:1` normal,
   `3:1`/`4.5:1` large, `3:1` UI), inspect colour-vision tiles for low-contrast
   collapse and confirm output format and sheet dimensions.
