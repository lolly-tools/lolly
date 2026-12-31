---
name: lolly-battlecards
description: Turn a table into one battlecard per row or n-up print sheets of shelf tickets, coupons and tiles with trim and crop marks using Battlecards (battlecards).
---

# Battlecards (battlecards)

Use `battlecards` to convert a single structured table (`data`, alias `t`) into
one card per row (`kind: "battlecard"`) or physical-trim print cards
(`kind: "ticket"`, `"coupon"`, or `"tile"`), either single per page or laid out
n-up on a print sheet with gutter and crop marks.

Choose a sibling tool when the source differs:

- `print-sheet` lays out finished **images or live Lolly tool links** across
  multiple pages with crosshair, dashed or frame cut marks.
- `card` builds one social tile, OG image, quote, speaker or video title card
  from fixed text fields instead of table rows.

Read [the battlecards workflow](skill/workflow.md) for table parsing rules,
n-up fit limits and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Put rows in `data` (`urlKey`: `t`) as `{ "columns": [...], "rows": [[...]] }`.
  Column 0 becomes the card title; remaining non-empty columns become fields.
- Set `kind` explicitly: `battlecard` (default), `ticket`, `coupon`, or `tile`.
  The `Sheet` section (`cardSize`, `sheetSize`, `gutterMm`, `cropMarks`) only
  applies to `ticket`, `coupon`, and `tile`.
- Check n-up physical fit before exporting: `coupon-dl` (210 x 99 mm) and
  `wristband` (254 x 25.4 mm) exceed the printable width of `a4-nup` and
  `letter-nup`; pair them with `a4-land-nup` or `a3-nup`.
- Treat `sheetSize: "single"` and n-up sheets as different render modes:
  `single` paginates every row with Markdown and the optional `Icon` column,
  while n-up sheets render one plain-text sheet capped at `cols * rows` cards.
- Pick `style` (`classic`, `executive`, `sanctuary`, `tactical`, `bold`,
  `editorial`), `ground` (`tint`, `lead`, `ink`, `surface`), `layout` (`auto`,
  `grid`, `stack`, `editorial`), and `density` (`auto`, `compact`,
  `comfortable`, `spacious`).
- Export `pdf` or `pdf-cmyk` for print, `svg` or `penpot` for vector editing,
  and `png`, `webp`, `avif`, `jpeg`, `tiff`, `cmyk-tiff` or `emf` for decks.
