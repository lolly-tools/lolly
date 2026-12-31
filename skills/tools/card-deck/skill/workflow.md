# Card Deck workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "card-deck",
  "format": "pdf-cmyk",
  "inputs": {
    "layoutMode": "uncut-sheet",
    "theme": "swiss",
    "artMode": "illustrations",
    "suitPalette": "brand-duo",
    "backStyle": "lattice",
    "indexStyle": "standard",
    "heading": "Autumn Studio Deck",
    "subheading": "54-Card Press Edition",
    "cutLines": true,
    "sheetMarks": true,
    "cornerRadiusMm": 3.5
  }
}
```

Supported formats: `pdf-cmyk`, `pdf`, `svg`, `penpot`, `png`, `webp`, `jpg`,
`tiff`, `cmyk-tiff`, `mp4`, `webm`, `gif`, `apng`, `webp-anim`. Use `jpg`, not
`jpeg`.

### Layout dimensions

| `layoutMode` | Size | Contents |
| --- | --- | --- |
| `uncut-sheet` | 615 x 585 mm | All 54 cards (9 x 6) |
| `court-showcase` | 297 x 210 mm (A4 landscape) | 8 cards (`AS`, `KH`, `QD`, `JC`, `AH`, `KS`, `JOKER1`, `BACK`) |
| `print-9up` | 210 x 297 mm (A4 portrait) | 9 poker cards (`sheetPage` 1 to 6) |
| `single-card` | 63.5 x 88.9 mm | One poker card (`targetRank` + `targetSuit`, or `JOKER1`/`JOKER2`/`BACK`) |
| `single-tarot` | 70 x 120 mm | One tarot card |
| `table-spread` | 1600 x 1000 px | 13 fanned cards plus 2 shoe backs |

## 2. Via local CLI

```bash
# Uncut 54-card Print PDF with press bleed and marks:
lolly run card-deck \
  --layoutMode=uncut-sheet \
  --theme=art-deco \
  --artMode=illustrations \
  --suitPalette=four-colour \
  --backStyle=sunburst \
  --heading="Autumn Studio Deck" \
  --subheading="54-Card Press Edition" \
  --bleed=3mm \
  --marks=crop,reg,bars \
  --export=pdf-cmyk \
  --output=deck-press.pdf

# Animated loop of the tabletop spread:
lolly run card-deck \
  --layoutMode=table-spread \
  --theme=classic \
  --motion=draw-reveal \
  --targetRank=A \
  --targetSuit=spades \
  --speed=1 \
  --seed=52 \
  --export=mp4 \
  --output=deck-reveal.mp4
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
Short `urlKey` aliases: `layoutMode` (`v`), `targetRank` (`r`), `targetSuit`
(`u`), `theme` (`st`), `artMode` (`am`), `motion` (`m`).

## 3. URL-only / small-model recipe

Editable link:

`/t/card-deck?v=court-showcase&st=bauhaus&am=emoji&emojiTheme=cosmic&suitPalette=four-colour&backStyle=bauhaus-grid&heading=Studio+Edition`

Animated reveal link:

`/t/card-deck?v=table-spread&st=classic&am=illustrations&m=draw-reveal&r=A&u=spades`

## 4. Gotchas and verification checklist

1. **Motion vs still exports**: `clock.__lollyFrameRender.stillPose` is `true`.
   Print and still exports (`pdf-cmyk`, `pdf`, `svg`, `penpot`, `png`, `webp`,
   `jpg`, `tiff`, `cmyk-tiff`) always settle to the static print layout even
   when `motion` is not `"none"`. Animated formats (`mp4`, `webm`, `gif`,
   `apng`, `webp-anim`) run loops lasting `6 / speed` seconds (`speed` 0.4 to
   2.5; manifest default 6 s).
2. **Home printing takes 6 sheets**: `print-9up` renders 9 poker cards per A4
   page. Export `sheetPage=1` through `sheetPage=6` to cover all 54 cards, and
   export `layoutMode: "single-card"` with `targetRank: "BACK"` separately for
   card backs.
3. **Sheet marks scope**: `cutLines` and `sheetMarks` render only on multi-card
   sheets (`uncut-sheet`, `court-showcase`, `print-9up`), never on
   `single-card`, `single-tarot` or `table-spread`. Add outer press bleed and
   marks with Print PDF export flags (`--bleed=3mm --marks=crop,reg,bars`).
4. **British spelling and format name**: use `suitPalette: "four-colour"` (not
   `"four-color"`). Use `jpg` (not `jpeg`).
5. **`minimal` theme replaces pip grids**: on number cards (2 to 10),
   `theme: "minimal"` draws large display numerals in place of standard pips,
   matching `artMode: "typographic"`.
6. **Catalog icons fallback**: `artMode: "brand-icons"` queries vector icons
   under `/icons/` (preferring core tier) and needs at least 4 matches; if
   fewer are available, standard suit paths render instead.
7. **Single-codepoint emoji sets**: `emojiTheme` (`classic`, `botanical`,
   `cosmic`, `party`, `craft`) uses single-codepoint glyphs with no ZWJ
   sequences for consistent rendering across emoji packs.
8. **Interactive web UI excluded from exports**: Shuffle, Flip all, Fan, Draw
   and the hidden Solitaire parlour carry `data-export-hide` and never appear
   in renders or exports.
9. **Sample defaults**: replace `heading` (`"Grand Studio Edition"`) and
   `subheading` (`"54-Card Press Deck · 310 gsm Linen Core"`). Confirm corner
   radius (`cornerRadiusMm`, default `3.5` mm), `ground` (`tint`, `lead`, `ink`,
   `surface`) and suit contrast (especially `inverted`) before press export.
