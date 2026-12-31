# Signature workflow

`signature` (`1.1.0`, `isolate: true`, `transparentBg: true`,
`convertPaths: false`) renders `1200x400` vector or alpha-capable raster
signatures. Declared formats: `svg`, `penpot`, `png`, `webp`, `avif`, `pdf`.

## 1. Via MCP (`lolly_render`)

Render a fountain-nib endorsement lockup to SVG:

```json
{
  "toolId": "signature",
  "format": "svg",
  "inputs": {
    "strokes": "M150,240L173,217L197,200L228,195L259,211L283,232L306,252L337,265L368,256L392,236L415,213L439,194L470,188L493,202L517,228L540,259L563,286L587,301L618,296L641,276L665,249L688,226L712,216L743,229L766,257L782,279L797,301L821,326L852,333L875,315L891,294L907,269L922,245L930,233",
    "penStyle": "fountain",
    "inkTone": "midnight",
    "penWidth": 6.5,
    "smoothing": 60,
    "presentation": "endorsement",
    "signerName": "Clara Vance",
    "signerTitle": "Managing Partner",
    "signedDate": "2026-04-14",
    "trim": true
  }
}
```

Use `format: "png"` or `"webp"` when transparency is needed in a raster asset.
Do not send real personal signatures to a hosted MCP server.

## 2. Via local CLI

No input id or `urlKey` in `signature` collides with `RESERVED` CLI flags.

```bash
# Bare transparent signature SVG from polyline strokes (browser-free resvg):
lolly signature --strokes="M150,240L210,200L270,255L340,210" --penStyle=brush --inkTone=black --penWidth=7 --smoothing=70 --presentation=transparent --trim=true --output=./sig.svg

# Archival stamp lockup as PNG:
lolly signature --strokes="M150,240L210,200L270,255L340,210" --penStyle=fine --inkTone=charcoal --penWidth=5 --presentation=stamp --signerName="A. Fournier" --signerTitle="Approved" --signedDate=2026-09-02 --export=png --output=./stamp.png

# Custom hex ink (requires inkTone=custom, which is the default):
lolly signature --strokes="M150,240L240,210L320,250" --inkTone=custom --color=#1f2937 --penWidth=4 --export=png --output=./sig.png
```

## 3. URL-only / small-model recipe

Every input defines a compact `urlKey`:

| Input id | `urlKey` | Input id | `urlKey` |
| --- | --- | --- | --- |
| `strokes` | `d` | `presentation` | `pr` |
| `penStyle` | `ps` | `signerName` | `sn` |
| `inkTone` | `it` | `signerTitle` | `st` |
| `color` | `c` | `signedDate` | `sd` |
| `penWidth` | `pw` | `trim` | `tr` |
| `smoothing` | `sm` | | |

Only share URLs carrying sample or placeholder strokes (never personal
signatures):

- Editable brush baseline:
  `/t/signature?d=M150,240L210,200L270,255L340,210&ps=brush&it=black&pw=7&sm=70&pr=baseline&tr=1`
- Direct SVG:
  `/tool/signature.svg?d=M150,240L210,200L270,255L340,210&ps=fountain&it=midnight&pw=6.5&pr=transparent&tr=1`

## 4. Gotchas and verification checklist

1. **`penWidth` clamp mismatch:** `tool.json` declares `max: 18`, but
   `hooks.js` clamps `penWidth` to `[0.25, 7]` (and caps derived `fountain`
   rich strokes at `8`/`4`, `brush` rich strokes at `10`, and `fine` at `7`).
   Setting `--penWidth=18` draws at `7`.
2. **Polyline vs rich curve SVG paths:** `parseStrokes()` handles uppercase
   `M`/`L` polylines (limits: `400` strokes, `6000` points, coordinate bound
   `100000`), enabling Chaikin `smoothing` (1 pass for `1..50`, 2 passes for
   `51..100`) and tapered ribbon polygons for `fountain` and `brush`. Any path
   containing curve/relative commands (`CcSsQqTtAaHhVvZzml`), including the
   default sample `strokes`, takes the `richPath` branch: smoothing is skipped
   (`smoothMode: "raw"`), `fountain`/`brush` fall back to uniform strokes, and
   `trim: true` relies on `host.geom.bounds`.
3. **Pre-filled default `strokes`:** the tool opens with a sample lowercase
   curve path. Pass `strokes: ""` for an empty pad.
4. **`inkTone` and `color`:** `color` is used only when `inkTone: "custom"`.
   Empty `color` leaves `currentColor` so ink adapts to light/dark themes.
   Presets pin `black` (`#111111`), `midnight` (`#1e3a5f`), `charcoal`
   (`#374151`) or `brand` (`{color.semantic.primary}`, fallback `color` or
   `#1f2937`).
5. **Lockup fields:** `signerName`, `signerTitle` and `signedDate` render only
   for `presentation: "endorsement"` or `"stamp"`. `baseline` adds a `×` mark
   and hairline rule without signer text.
6. **Transparency and formats:** `jpg` is intentionally absent. `beforeExport`
   sets `ctx.opts.background = "transparent"` when `transparentBg` is enabled.
   `browser-free.json` verifies `resvg` compatibility across all four cases.
7. **Interactive pad limits:** finger/stylus/mouse drawing, undo and clear are
   web-canvas controls only (using `__lollyCommit`). Very long signatures make
   unwieldy share URLs (input `maxLength: 20000`).
8. **Verify before delivery:** confirm `trim` leaves enough padding, check ink
   contrast on the target background, verify no warning note reports skipped or
   truncated strokes, and keep personal signatures off public URLs.
