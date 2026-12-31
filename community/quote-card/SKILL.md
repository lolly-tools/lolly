---
name: lolly-quote-card
description: Design branded quotation cards, speaker pull quotes, scholarly citations, highlighted phrases and animated quote clips using Quote (quote-card).
---

# Quote (quote-card)

Use `quote-card` for editorial quotations, testimonials, pull quotes, speaker
cards, scholarly citations, backdrop-photo quote frames and animated text
reveals. Note the ID split: `quote-card` creates quotation artwork, whereas
`quote` (Sales Quote) builds priced line-item proposals.

Compare with sibling tools:
- `quote` (Sales Quote) for line-item estimates with subtotal, discount and tax.
- `card` (`kind: "quote"`) for simpler channel-sized social tiles matching a
  multi-card series.
- `pricing-table` for multi-tier plan comparisons.
- `scorecard` for scored criteria with progress bars.
- `brief` for one-page Markdown memos.

Read [the quote-card workflow](skill/workflow.md) for layout behavior, `phrase`
and `motion` pairings, MCP/CLI/URL examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- `quote` is required. Use `phrase` to copy an exact (or case-insensitive)
  substring of `quote` for emphasis; unmatched phrases highlight nothing.
- Pick `layout`: `beside`, `centred` (British spelling), `type`, `glyph`,
  `pull`, `citation`, `portrait`, or `marker`.
- Pick `style` (`classic`, `sanctuary`, `swiss`, `editorial`, `contrast`,
  `tinted`) and `ground` (`lead`, `ink`, `paper`; defaults to `lead`).
- `brandLogo` defaults to `false` here (unlike `card` and `link-card`).
- Clear `role: ""` (and `name` if unattributed) so sample defaults do not leak
  onto historical or citation quotes.
- Pair `motion: "sweep"` with `layout: "marker"` and a matching `phrase`;
  otherwise `sweep` falls back to a plain block fade.
- Still exports (`png`, `pdf`, `pdf-cmyk`, `cmyk-tiff`, `pptx`) always render
  the finished card; animated formats (`mp4`, `webm`, `gif`, `apng`,
  `webp-anim`, and SVG with motion) play the sequence.
