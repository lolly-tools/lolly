---
name: lolly-scorecard
description: Score deals, vendors, audits or launch readiness against criteria with bars, verdicts, Markdown evidence and an overall score using Scorecard (scorecard).
---

# Scorecard (scorecard)

Use `scorecard` to evaluate an opportunity, vendor shortlist, audit, or launch
gate against up to 16 weighted-free criteria, each with a visual bar, a verdict
label (`Strong`, `Mixed`, `Risk`, or `Open`), optional Markdown evidence, and
an averaged overall score.

Compare with sibling tools:
- `pricing-table` for side-by-side plan and feature matrices.
- `quote` (Sales Quote) for priced line-item proposals with arithmetic totals.
- `card` for single social or video tiles.
- `quote-card` for quotation graphics and citations.
- `brief` for narrative one-page Markdown memos without score bars.

Read [the scorecard workflow](skill/workflow.md) for score parsing rules,
column matching, verdict bands, MCP/CLI/URL examples and limits. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- Supply rows in `criteria` (URL alias `t`) as `{ "columns": [...],
  "rows": [[...]] }`. Headings matching `Criterion`/`Name`/`Item`/`Area`,
  `Score`/`Rating`/`Value`/`Grade`/`Confidence`/`%`, and
  `Evidence`/`Notes`/`Why`/`Comment`/`Detail` map automatically; otherwise
  columns 0, 1, and 2 are used.
- Keep non-empty criteria to **16 rows maximum**; rows beyond 16 are silently
  dropped by `hooks.js`.
- Pick `scale` as a string: `"1"` (default, 0 to 1), `"5"`, `"10"`, or `"100"`.
  Fractions (`4/5`) and percents (`80%`) parse independently of `scale`.
- Leave a score blank for unknown items (`Not yet` / `Open`), which are
  excluded from the overall average while still counted in `X of Y scored`.
- Evidence cells render safe Markdown (`**bold**`, `*italic*`, links).
- Pick `barStyle` (`solid`, `segmented`, `outline`, `pill`), `style`
  (`classic`, `executive`, `sanctuary`, `signal`, `editorial`, `minimal`),
  `orientation` (`landscape`, `portrait`, `wide`), `ground` (`tint`, `lead`,
  `ink`, `surface`), `density`, `layout` (`auto`, `columns`, `list`, `tiles`),
  and `motion` (`none`, `fade`, `rise`).
- Export formats: `png`, `svg`, `pdf`, `jpeg` (not `jpg`), `webp`, `mp4`,
  `webm`, `gif`, `html`.
