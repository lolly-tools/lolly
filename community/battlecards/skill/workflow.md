# Battlecards workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `battlecards` first when checking `cardSize` or
`sheetSize` trim dimensions. Pass `data` as a `{ "columns", "rows" }` object
so commas inside cells stay intact.

```json
{
  "toolId": "battlecards",
  "format": "pdf",
  "inputs": {
    "kind": "battlecard",
    "style": "executive",
    "ground": "surface",
    "layout": "grid",
    "orientation": "landscape",
    "title": "Competitive brief",
    "footer": "Internal sales guide",
    "data": {
      "columns": ["Topic", "Why they ask", "What to say", "Proof point"],
      "rows": [
        [
          "Offline reliability",
          "Field teams lose coverage on site.",
          "Workflows run locally with zero cloud lag.",
          "Demo the full export path in flight mode."
        ]
      ]
    }
  }
}
```

For n-up print tickets, switch `kind` to `"ticket"`, `"coupon"`, or `"tile"`
and pick a matching `cardSize` and `sheetSize`:

```json
{
  "toolId": "battlecards",
  "format": "pdf-cmyk",
  "inputs": {
    "kind": "ticket",
    "style": "tactical",
    "cardSize": "shelf-ticket",
    "sheetSize": "a4-nup",
    "gutterMm": 6,
    "cropMarks": true,
    "data": {
      "columns": ["Item", "Price", "Note"],
      "rows": [
        ["Harbour Roast 1 kg", "$24.50", "Whole bean"],
        ["Oat Barista 1 L", "$4.80", "Unsweetened"]
      ]
    }
  }
}
```

Declared formats: `pdf`, `svg`, `penpot`, `pdf-cmyk`, `emf`, `png`, `webp`,
`avif`, `jpeg`, `tiff`, `cmyk-tiff`.

## 2. Via local CLI

No input id or `urlKey` collides with reserved CLI flags, so pass flags
directly. Quote JSON table payloads carefully.

```bash
lolly run battlecards \
  --kind=ticket \
  --style=tactical \
  --cardSize=shelf-ticket \
  --sheetSize=a4-nup \
  --gutterMm=6 \
  --cropMarks=true \
  --data='{"columns":["Item","Price","Note"],"rows":[["Harbour Roast 1 kg","$24.50","Whole bean"],["Oat Barista 1 L","$4.80","Unsweetened"]]}' \
  --export=pdf \
  --output=shelf-tickets.pdf
```

For single-card battlecards, keep `--kind=battlecard`, choose
`--orientation=landscape` (`1200 x 900 px`) or `portrait` (`900 x 1200 px`),
and omit `Sheet` flags.

## 3. URL-only / small-model recipe

Editable link for layout and style (`t` is the `urlKey` alias for `data`; keep
large tables in MCP or CLI instead of query strings):

`/t/battlecards?kind=battlecard&style=executive&ground=surface&layout=grid&title=Competitive+brief&orientation=landscape`

Keep internal sales guides, pricing sheets, or unreleased claims out of public
URLs.

## 4. Gotchas and verification checklist

1. **String table parsing splits naively:** When `data` is a string instead of
   `{ columns, rows }`, `hooks.js` splits on `\t` (if present in row 0) or `,`
   with no CSV quote handling. Always pass JSON `{ columns, rows }` for cells
   containing commas or Markdown.
2. **N-up sheet limits and plain text:** In `ticket`, `coupon`, or `tile` mode
   with `sheetSize` other than `single`, output is ONE sheet capped at
   `cols * rows` cards (extra rows are not paginated). N-up cards render plain
   text only: Markdown syntax prints literally and the `Icon` column renders as
   a text field. Empty `data` falls back to one demo sample card.
3. **Single-page mode vs n-up mode:** With `sheetSize: "single"`, each row
   paginates onto its own card with Markdown formatting and the optional `Icon`
   header slot, while `hooks.js` still enforces the minimum-text fit check
   against `cardSize` (or custom canvas size if changed from `1200 x 900 px`).
4. **Hard refusal on export:** `beforeExport` throws when card trim exceeds the
   sheet printable area (margin is `10 mm` with `cropMarks: true`, `6 mm` with
   `cropMarks: false`) or when any row exceeds estimated lines at minimum text
   size (`7 pt` for `ticket`/`coupon`, `8 pt` for `battlecard`/`tile`). In
   particular, `coupon-dl` (`210 x 99 mm`) and `wristband` (`254 x 25.4 mm`)
   fail on `a4-nup` (`210 x 297 mm`) and `letter-nup` (`215.9 x 279.4 mm`); use
   `a4-land-nup` or `a3-nup`.
5. **Icon column placement:** In `battlecard` or `single` mode, a column named
   `Icon` (case-insensitive) renders in the top-right header slot rather than
   inside the field grid.
6. **Verify before delivery:** Check `warnings` and `cardSize` notices for
   refusal errors, confirm every row appears on the sheet or page count, and
   inspect long Markdown cells for shrink-fit readability.
