# Sales Quote workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "quote",
  "format": "pdf",
  "inputs": {
    "heading": "Renewal quote",
    "customer": "Alder Systems",
    "number": "Q-2061",
    "date": "2026-11-08",
    "validUntil": "2026-12-15",
    "currency": "GBP",
    "lines": {
      "columns": ["Item", "Quantity", "Unit price"],
      "rows": [
        ["Annual workspace seats", "45", "240"],
        ["Single sign-on and audit logs", "1", "3600"],
        ["Optional launch workshop", "1", ""]
      ]
    },
    "discount": 10,
    "tax": 20,
    "taxLabel": "VAT",
    "highlight": 3,
    "style": "executive",
    "orientation": "portrait",
    "ground": "tint",
    "notes": "Net 30 payment terms."
  }
}
```

Supported formats: `pdf`, `png`, `svg`, `jpeg`, `webp`. Note that JPEG export
uses `jpeg` (not `jpg`), and there is no `html`, `csv`, `json`, or video export.

## 2. Via local CLI

```bash
lolly run quote \
  --heading="Retainer proposal" \
  --customer="Harbour Advisory" \
  --number="Q-2048" \
  --currency=USD \
  --discount=5 \
  --tax=0 \
  --lines='{"columns":["Item","Quantity","Unit price"],"rows":[["Design direction","3","4200"],["System reviews","3","1800"]]}' \
  --style=sanctuary \
  --orientation=portrait \
  --export=pdf \
  --output=quote.pdf
```

No input ID or `urlKey` (`t` for `lines`) collides with reserved CLI flags,
so bare flags work. Pass `lines` as JSON `{columns, rows}` or compact
tilde-delimited text (`Item,Quantity,Unit price~Row1Col1,Row1Col2,Row1Col3`),
not raw multiline CSV.

## 3. URL-only / small-model recipe

Editable link using alias `t` for `lines` (rows joined by `~`, URI-encoded
cells joined by `,`):

`/t/quote?heading=Sprint+scope&customer=Kestrel+Studio&number=Q-2074&currency=EUR&tax=21&t=Item,Quantity,Unit%20price~Discovery,1,2800~Build,1,5200`

Never put confidential customer pricing or private terms into public URL query
strings.

## 4. Gotchas and verification checklist

1. **Number parsing rule**: `readNumber` strips currency symbols and spaces,
   treating a single `.` or `,` followed by exactly 3 digits as a thousands
   separator (`"2,672"` and `"1.500"` become `2672` and `1500`). Mixed
   separators treat the last separator as decimal (`"2.672,50"` becomes
   `2672.5`).
2. **Priced later vs pending quantity**: an empty unit price renders `-` and
   `Priced later` while staying out of totals. A `?` or non-numeric quantity
   marks the line pending and holds Subtotal, Discount, Tax and Total at `...`
   (ellipsis glyph).
3. **Formulas require `host.calc`**: cells starting with `=` are evaluated
   only on shells exposing `host.calc` (row 1 is the header row, so `=B2*0.9`
   targets row 1 of `lines.rows`). Without `host.calc`, formula text reads as
   missing/pending instead of extracting digits. Failed formulas show
   `Check formula` and hold totals at ellipsis. Volatile functions (`NOW`,
   `RAND`) evaluate once per edit so exports match the preview.
4. **Calculation order**: discount reduces subtotal first, then tax multiplies
   `(subtotal - discountAmount)`. Whole numbers omit decimals; fractional
   amounts print 2 decimals.
5. **Dates follow currency locale**: `date` and `validUntil` (`YYYY-MM-DD`)
   format using the selected `currency` locale (for example `EUR` uses
   `en-IE`, `USD` uses `en-US`).
6. **Blank rows skipped before `highlight`**: empty rows are filtered out
   before applying 1-based `highlight`, so verify row numbering matches visible
   lines. Confirm totals, currency symbol, `taxLabel` and `notes` before
   sending.
