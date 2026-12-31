# Logo Wall workflow

## 1. Via MCP (`lolly_render`)

Query `lolly://assets` first to collect real logo asset IDs. For placeholder
mock-ups only, use the built-in placeholder SVGs under
`/tools/logo-wall/assets/` (for example `your-logo.svg`, `logo-here.svg`,
`company.svg`, `sponsor.svg`, `brand-name.svg`, `sample-co.svg`,
`example.svg`, `partner-name.svg`, `wordmark.svg`).

```json
{
  "toolId": "logo-wall",
  "format": "svg",
  "inputs": {
    "arrangement": "wall",
    "style": "gallery",
    "ground": "surface",
    "transparentBg": false,
    "columns": 4,
    "tierHeadings": true,
    "tierSizing": "step",
    "vectorizeAll": true,
    "logos": [
      {
        "logo": { "source": "remote", "id": "/tools/logo-wall/assets/your-logo.svg" },
        "tier": "Gold partners",
        "presence": "large"
      },
      {
        "logo": { "source": "remote", "id": "/tools/logo-wall/assets/company.svg" },
        "tier": "Gold partners",
        "presence": "large"
      },
      {
        "logo": { "source": "remote", "id": "/tools/logo-wall/assets/sponsor.svg" },
        "tier": "Silver partners"
      },
      {
        "logo": { "source": "remote", "id": "/tools/logo-wall/assets/example.svg" },
        "tier": "Silver partners"
      }
    ]
  }
}
```

Declared formats: `png`, `svg`, `penpot`, `pdf`, `dxf`, `jpg`, `webp`, `avif`,
`tiff`, `emf`, `eps`, `pdf-cmyk`.

## 2. Via local CLI

No input id collides with reserved CLI flags. Pass `logos` as a JSON array.
String IDs (catalog IDs or `/tools/logo-wall/assets/*.svg`) are accepted in
each block's `logo` field.

```bash
lolly run logo-wall \
  --arrangement=pair \
  --joiner=cross \
  --plate=auto \
  --ground=surface \
  --transparentBg=false \
  --logos='[{"logo":"/tools/logo-wall/assets/your-logo.svg"},{"logo":"/tools/logo-wall/assets/company.svg"}]' \
  --export=svg \
  --output=co-brand-pair.svg
```

For headless `resvg` rendering without a 2D canvas, disable pixel-dependent
options (`--trim=false --balance=false --knockout=false`) if you want zero
skipped-step warnings.

## 3. URL-only / small-model recipe

Editable link for wall styling (no `urlKey` aliases exist; use full input ids
and keep uploaded/local logos in MCP or CLI):

`/t/logo-wall?arrangement=wall&style=editorial&columns=3&ground=surface&transparentBg=false&vectorizeAll=true`

Uploaded user logo files are local bytes and cannot ride inside a share link.

## 4. Gotchas and verification checklist

1. **`transparentBg` auto-flips off:** `transparentBg` defaults to `true`, so
   untouched exports have no background fill. Explicitly setting `ground` or
   `background` (without touching `transparentBg`) flips `transparentBg` to
   `false`. `style: "monolith"` always exports an opaque band fill for PNG,
   WebP and JPEG. Setting a custom `background` while `ground` is `lead` or
   `ink` triggers an info notice; pick `ground: "surface"` to draw that custom
   colour.
2. **Headless pixel-access limits:** `trim` (margin crop), `knockout` (white
   box removal, requires `trim: true`), `balance` (optical-weight sizing, `wall`
   only), and tracing **raster** logos (`vectorize`/`vectorizeAll`) need a 2D
   canvas (`host.raster`). Without `@napi-rs/canvas`, those steps are skipped
   with a warning via `host.log`. SVG logos are still recoloured losslessly to
   `inkColor` with no pixel access required.
3. **`pair` caps at two logos:** `arrangement: "pair"` renders only the first
   two non-empty logos and emits an info notice for extra entries. `pair` and
   `strip` ignore `balance` and fail export if a mark would render under `8 px`
   tall at the chosen canvas size.
4. **Tier grouping and `repeat`:** Tiers group case-insensitively in order of
   first appearance (or in the order of an active design system `tool-table`
   presence rule, if declared). With `tierSizing: "step"`, each tier below the
   first adds one column per row. Step & repeat (`repeat`: `grid`, `brick`, or
   `checker`, with `repeatRows` `2`-`16`) ignores `tier`.
5. **Per-logo overrides:** Each block supports `presence` (`hero` x1.6,
   `large` x1.25, `normal` x1, `small` x0.72), `scale` (`25`-`300` slider,
   clamped `5`-`400` in `hooks.js`), `opacity` (`0`-`1`), `filter` (`none` or
   `grayscale`), `vectorize`, and `tune` (unlocks per-logo `threshold`,
   `invert`, `detail`, `smoothing`).
6. **Verify before delivery:** Read `warnings` for skipped canvas work or small
   lockup failures, confirm `transparentBg` matches the target surface, verify
   no white box remains behind raster logos when `knockout` is active, and
   confirm `pair` / `strip` aspect ratios look balanced (the hook restages
   columns and rows when export dimensions change).
