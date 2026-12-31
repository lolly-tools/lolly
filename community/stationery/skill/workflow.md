# Stationery workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "stationery",
  "format": "pdf-cmyk",
  "inputs": {
    "piece": "business-card-front",
    "style": "swiss",
    "edgeStyle": "sharp",
    "layout": "classic",
    "ground": "piece",
    "brandLogo": true,
    "firstname": "Nadia",
    "lastname": "Okafor",
    "jobTitle": "Head of Design",
    "email": "nadia@example.com",
    "phone": "+44 20 7946 0142",
    "company": "Northline Studio",
    "url": "northline.studio"
  }
}
```

For `letterhead`, include `address` and Markdown `body` (`**bold**`,
`*italic*`, and `- ` list items). For `business-card-back` or `comp-slip`, set
`tagline` (for example `"With compliments"`).

Declared formats: `pdf`, `pdf-cmyk`, `svg`, `penpot`, `png`, `jpg`, `webp`,
`tiff`, `cmyk-tiff`.

## 2. Via local CLI

No input id collides with reserved CLI flags, so pass flags directly.

```bash
lolly run stationery \
  --piece=letterhead \
  --style=editorial \
  --edgeStyle=hairline \
  --firstname="Nadia" \
  --lastname="Okafor" \
  --jobTitle="Head of Design" \
  --company="Northline Studio" \
  --address="12 Barrow Lane, Bristol BS1 4QD" \
  --email="nadia@example.com" \
  --phone="+44 20 7946 0142" \
  --url="northline.studio" \
  --body=$'Dear Sam,\n\nThe revised drawings are attached.\n\nWith thanks,' \
  --export=pdf \
  --output=letterhead-okafor.pdf
```

The tool sets `filenameFrom: ["piece", "lastname"]` and `printMarks: true` when
the shell applies crop/bleed marks.

## 3. URL-only / small-model recipe

Editable link (this tool defines no `urlKey` aliases, so use full input ids):

`/t/stationery?piece=business-card-front&style=swiss&edgeStyle=sharp&firstname=Nadia&lastname=Okafor&jobTitle=Head+of+Design&company=Northline+Studio`

Avoid putting personal phone numbers, street addresses, or private letter
bodies in public share links.

## 4. Gotchas and verification checklist

1. **One-line name refusal:** On `name-badge` (`90 x 60 mm`) and
   `email-signature` (`600 x 180 px`), `hooks.js` requires `firstname + lastname`
   to fit on one line at `12 px` minimum (roughly 42 characters max on
   `name-badge`, 55 characters max on `email-signature` using the hook's `0.56`
   em estimate). Exceeding that limit sets an error notice on `lastname` and
   throws in `beforeExport`.
2. **Piece-specific fields:**
   - `business-card-front`: renders logo/wordmark, name, role, and
     `email` / `phone` / `url` (omits `address`, `tagline`, and `body`).
   - `business-card-back`: renders logo/wordmark and `tagline` on the `lead`
     (accent) field when `ground` is `"piece"`.
   - `letterhead`: renders `body` (Markdown, CRLF line endings normalized) and
     a single `address · email · phone · url` footer line.
   - `comp-slip`: renders `tagline` and the single footer line.
   - `name-badge`: renders logo/wordmark, name, role, and `company`.
   - `email-signature`: renders logo/wordmark, name, role, and the single footer
     line.
3. **Colour inputs and `bold` style:** `color` is the Ink input, `background`
   is Paper, and `accent` drives edge bars and rules. `style: "bold"` adds a
   solid accent band on front pieces only (not on `business-card-back`).
4. **Logo fallback warning:** If `brandLogo` is `true` and the active design
   system has no matching logo slot for the background polarity, `company` (or
   `fullName` if `company` is empty) prints as the wordmark and a preview-only
   warning (`data-export-hide`) appears.
5. **No n-up imposition built in:** Each export produces a single piece at true
   trim size. Route finished cards or badges to `print-sheet` for multi-up A4,
   Letter, or A3 print sheets.
6. **Verify before delivery:** Confirm the exported trim matches the selected
   `piece`, inspect `footerLine` for crowding on long addresses, and check
   Markdown paragraph and bullet breaks on `letterhead`.
