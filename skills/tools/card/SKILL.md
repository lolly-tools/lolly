---
name: lolly-card
description: Create responsive social tiles, link previews, release notes, speaker highlights, quote tiles and video title cards using Card (card).
---

# Card (card)

Use `card` as the single responsive card tool across tall, square, wide and
banner sizes in the active design system. Prefer `card` with `kind: "link"`
over the deprecated `link-card` tool for all new link previews.

Use sibling tools when a piece needs more structure or math:
- `quote-card` for full editorial quotations, `phrase` marker highlights,
  academic citation metadata, `backdrop` photos, animated text motion, or
  `pdf-cmyk`/`pptx`/`md`/`txt` export.
- `quote` (Sales Quote) for priced line-item proposals with subtotal, discount
  and tax calculations.
- `pricing-table` for multi-plan comparison matrices.
- `scorecard` for criteria scored with progress bars and an overall average.
- `brief` for multi-section one-page Markdown memos.

Read [the card workflow](skill/workflow.md) for per-kind field visibility,
MCP/CLI/URL examples and overflow rules. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Pick `kind`: `message`, `release`, `speaker`, `quote`, `link`, `title-card`,
  `lower-third`, `chapter`, or `end-card`. Each kind shows only its own slots.
- Pick `size`: `og-horizontal` (1200x630), `square` (1080x1080), `portrait`
  (1080x1350), `story` (1080x1920), `twitter-summary` (1200x600), `hd-16x9`
  (1920x1080), or `banner` (1500x500).
- Pick `style` (`classic`, `sanctuary`, `editorial`, `contrast`, `framed`,
  `tinted`), `ground` (`surface`, `tint`, `lead`, `ink`; defaults to `surface`),
  and `contentLayout` (`auto`, `split`, `stack`, `text`).
- `url` never fetches page metadata or thumbnails. Supply `heading`, `body`,
  and `siteName` explicitly; leave `image` empty on `kind: "link"` for a
  monogram panel.
- Clear or override sample defaults (`version`, `chapterNumber`, `url`,
  `siteName`, `sourceAuthor`, `jobTitle`, `cta`, `body`, `heading`) on any
  kind that displays them.
- `card` refuses export if copy cannot fit at the minimum pixel floor; shorten
  text or pick a larger `size`.
