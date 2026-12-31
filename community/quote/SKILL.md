---
name: lolly-quote
description: Build a branded sales quote with line items, quantities, unit prices, discount, tax and calculated totals using Sales Quote (quote).
---

# Sales Quote (quote)

Use `quote` for customer proposals and cost estimates computed from a table of
line items (item, quantity, unit price). Note the ID split: `quote` is **Sales
Quote** (pricing math), whereas `quote-card` creates quotation tiles and pull
quotes.

Compare with sibling tools:
- `quote-card` for speaker quotations, testimonials, pull quotes and citations.
- `pricing-table` for side-by-side multi-tier plan comparisons and feature
  matrices without subtotal/tax arithmetic.
- `scorecard` for criteria scored with progress bars and an overall average.
- `card` for social and video tiles across standard aspect ratios.
- `brief` for narrative one-page Markdown memos.

Read [the sales quote workflow](skill/workflow.md) for table parsing, formula
rules, number formats, MCP/CLI/URL examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Supply line items in `lines` (URL alias `t`) as `{ "columns": [...],
  "rows": [[...]] }`. Headings matching `Item`/`Product`/`Description`,
  `Quantity`/`Qty`/`Units`/`Seats`, and `Unit price`/`Price`/`Rate` map
  automatically; otherwise columns 0, 1, and 2 are used in that order.
- Leave a unit price blank to mark a row `Priced later` (excluded from totals).
  Put `?` in quantity to hold that line and all totals at an ellipsis until
  finalized.
- Pick `currency` (`EUR`, `USD`, `GBP`, `CHF`, `JPY`, `AUD`, `CAD`, `SEK`,
  `INR`), plus optional `discount` (0 to 100), `tax` (0 to 100), and
  `taxLabel` (default `VAT`). Tax applies after discount.
- Set `highlight` (1-based line number, `0` for none) to call out one row.
- Pick `style` (`classic`, `executive`, `sanctuary`, `editorial`, `signal`,
  `minimal`), `orientation` (`landscape`, `portrait`, `wide`), `ground`
  (`tint`, `lead`, `ink`, `surface`), `density`, and `layout` (`auto`, `page`,
  `summary`).
- Export formats are `pdf`, `png`, `svg`, `jpeg` (not `jpg`), and `webp`.
