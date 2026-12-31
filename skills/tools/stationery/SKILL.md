---
name: lolly-stationery
description: Create print-trimmed business cards, A4 letterhead, DL compliments slips, name badges and 600x180 email signature blocks using Stationery (stationery).
---

# Stationery (stationery)

Use `stationery` for matching brand identity pieces sized to real print trims
(`business-card-front`, `business-card-back`, `letterhead`, `comp-slip`,
`name-badge`) plus a `600 x 180 px` `email-signature` graphic.

Choose a sibling tool when the job differs:

- `print-sheet` lays finished cards or name badges n-up onto A4, Letter or A3
  sheets with cut marks.
- `signature` draws a handwritten signature image (SVG/PNG on transparency),
  not a contact email signature block.
- `certificate` produces completion, award and appreciation certificates.

Read [the stationery workflow](skill/workflow.md) for field visibility per
piece, trim fit limits and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `piece` explicitly: `business-card-front` (85 x 55 mm),
  `business-card-back` (85 x 55 mm), `letterhead` (A4, 210 x 297 mm),
  `comp-slip` (DL, 210 x 99 mm), `name-badge` (90 x 60 mm), or
  `email-signature` (600 x 180 px).
- Check which copy fields print on each piece: `body` (Markdown) prints only on
  `letterhead`, `tagline` prints only on `business-card-back` and `comp-slip`,
  and `address` appears on `letterhead`, `comp-slip`, and `email-signature`
  (not `business-card-front`).
- Keep names concise on `name-badge` and `email-signature`: `hooks.js` refuses
  export when the full name cannot fit on one line at `12 px` minimum.
- Use `ground: "piece"` (default) so `business-card-back` uses `lead` and all
  other pieces use `tint`, or force `tint`, `lead`, `ink`, or `surface`.
- Pair `style` (`classic`, `sanctuary`, `swiss`, `editorial`, `bold`,
  `minimal`), `edgeStyle` (`brand`, `sharp`, `hairline`, `accent`, `none`), and
  `layout` (`classic`, `stack`, `side`).
