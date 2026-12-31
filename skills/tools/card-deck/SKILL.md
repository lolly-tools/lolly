---
name: lolly-card-deck
description: Design a 54-card playing deck from the active design system as uncut press sheets, 9-up A4 home-print sheets, single poker/tarot cards, or animated shuffle and deal loops using Card Deck (card-deck).
---

# Card Deck (card-deck)

Use `card-deck` to generate a complete 54-card deck (52 standard cards, 2
Jokers and card back) styled from the active design system across eight themes,
ready for Print PDF finishing or seamless animated loops.

Compare with sibling tools:
- `card` for responsive single social, OG, link, release, speaker or quote
  tiles (not playing cards).
- `quote-card` for editorial quotations with marker highlights and citations.
- `battlecards` for sales comparison sheets.

Read [the card-deck workflow](skill/workflow.md) for layout dimensions,
6-page home printing, MCP/CLI/URL examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Pick `layoutMode` (`urlKey: "v"`): `uncut-sheet` (54 cards, 615x585 mm),
  `court-showcase` (8 cards, A4 landscape 297x210 mm), `print-9up` (9 cards,
  A4 portrait 210x297 mm; set `sheetPage` 1 to 6), `single-card` (63.5x88.9
  mm), `single-tarot` (70x120 mm), or `table-spread` (1600x1000 px).
- Pick `theme` (`urlKey: "st"`): `swiss`, `classic`, `art-deco`, `bauhaus`,
  `botanical`, `arcade`, `cyber`, or `minimal`.
- Pick `artMode` (`urlKey: "am"`): `illustrations`, `brand-icons`, `emoji`
  (single-codepoint sets via `emojiTheme`), `typographic`, or `brand-mark`.
- Use British spelling `suitPalette: "four-colour"` (not `"four-color"`), and
  format `jpg` (not `jpeg`).
- **Still exports ignore `motion`**: `pdf-cmyk`, `pdf`, `svg`, `png`, `webp`,
  `jpg`, `tiff` and `cmyk-tiff` always render the crisp still layout. Video
  formats (`mp4`, `webm`, `gif`, `apng`, `webp-anim`) animate `motion`.
- Replace sample defaults (`heading`: `"Grand Studio Edition"`, `subheading`:
  `"54-Card Press Deck · 310 gsm Linen Core"`) before delivering branded decks.
