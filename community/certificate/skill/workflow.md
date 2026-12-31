# Certificate workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "certificate",
  "format": "pdf",
  "inputs": {
    "certKind": "completion",
    "style": "engraved",
    "pageSize": "a4-landscape",
    "seal": true,
    "sealStyle": "crest",
    "firstname": "Ana",
    "lastname": "Kovac",
    "awardtopic": "Container Fundamentals",
    "awarddate": "2026-06-18",
    "presenter": "Maya Lindqvist",
    "presenterTitle": "Programme Director",
    "company": "Northwind Institute",
    "serial": "No. 2026-0413",
    "brandLogo": true,
    "logoStyle": "auto",
    "language": "en"
  }
}
```

For animated awards, set `"motion": "confetti"` (or `"fade"`, `"reveal"`,
`"shimmer"`) and export `"mp4"`, `"webm"`, `"gif"`, `"apng"`, or `"webp-anim"`
(manifest default clip length is `6` seconds).

Declared formats: `pdf`, `pdf-cmyk`, `svg`, `penpot`, `png`, `jpg`, `webp`,
`tiff`, `cmyk-tiff`, `mp4`, `webm`, `gif`, `apng`, `webp-anim`.

## 2. Via local CLI

No input id or `urlKey` collides with reserved CLI flags. Pass flags directly
(or batch from a CSV whose headers match `firstname`, `lastname`, `awardtopic`,
`awarddate`, and optional `language`, `serial`, `presenter`, `presenterTitle`,
`company`).

```bash
lolly run certificate \
  --certKind=award \
  --style=modern \
  --pageSize=a4-landscape \
  --firstname="Tomas" \
  --lastname="Herrera" \
  --awardtopic="The 2026 Innovation Award" \
  --awarddate=2026-05-09 \
  --presenter="Ingrid Sorensen" \
  --presenterTitle="Chair of the Jury" \
  --company="Northwind Institute" \
  --serial="No. 2026-0413" \
  --export=pdf \
  --output=award-herrera.pdf
```

For roster runs in the app, **Bulk from rows** accepts CSV columns named after
the input ids; any omitted column keeps the form's current value.

## 3. URL-only / small-model recipe

Editable link using declared `urlKey` aliases (`k`, `st`, `ps`, `mo`, `lv`,
`se`, `ss`, `ln`):

`/t/certificate?k=completion&st=classic&ps=a4-landscape&se=true&ss=crest&ln=de&firstname=Ana&lastname=Kovac&awardtopic=Container+Fundamentals&awarddate=2026-06-18`

Keep personal recipient lists and internal reference numbers out of public
URLs.

## 4. Gotchas and verification checklist

1. **`participation` is English-only in `hooks.js`:** The `CT_TEXT` table
   translates `completion`, `achievement`, `award`, and `appreciation`, but has
   no entries for `Certificate of Participation` or `participated in`. When
   `certKind: "participation"` is combined with a non-English `language`, the
   title and citation stay in English while `Date` and `awarddate` translate.
   Override `heading` if a translated title is required (the citation line
   cannot be overridden).
2. **`heading` replaces only the title:** Leaving `heading` empty follows
   `certKind` and `language`. Typing a title leaves the citation line tied to
   `certKind`.
3. **Colour overrides default to empty:** `accent`, `color` (ink), and
   `background` (paper) start empty so the certificate follows the active
   design system colourway. `celebration` prints on the colourway's lead
   colour; `modern` and `brutal` use `accent` (or lead) for the panel or band.
4. **Language codes and RTL:** Supported explicit codes are `en`, `zh`, `es`,
   `hi`, `bn`, `ur`, `ar`, `fr`, `pt`, `de`, `ja`, `it`, `vi`, `tl`, `ko`,
   `id`, `ms`, `nl`, `ro`, `sv`, `cs`, `no`, `zh-hant`, `bg`, `tr`, `uk`, `pl`
   (empty follows app language). `ar` and `ur` switch the sheet to `dir="rtl"`.
   Aliases `zh-cn`, `zh-tw`, `pt-br`, and `jp` normalize in `hooks.js`.
5. **Logo fallback warning:** If `brandLogo` is `true` and the active design
   system lacks a matching logo slot for the ground/polarity, `company` prints
   alone and a preview-only warning (`data-export-hide`) appears on screen.
6. **Print size vs custom canvas size:** Print presets export at true physical
   dimensions (`a4-landscape` 297 x 210 mm, `a4-portrait` 210 x 297 mm,
   `letter-landscape` 11 x 8.5 in, `letter-portrait` 8.5 x 11 in). `screen`,
   `slide`, `social-landscape`, `social-square`, `social-portrait`, `story`,
   and `banner` export in pixels.
7. **Verify before delivery:** Confirm spelling of `firstname`/`lastname` and
   `awardtopic`, verify `awarddate` formatting matches `language`, confirm
   still exports show the settled pose (no mid-animation frames), and check
   long names for clean 1- or 2-line fit.
