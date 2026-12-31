---
name: lolly-link-card
description: Legacy deprecated link preview card kept for older saved links (link-card); use card with kind=link for all new work.
---

# Link Card (link-card) [Deprecated]

`link-card` is **deprecated** (`deprecated: true`, `listed: false`,
`replacedBy: "card"`). Use `card` with `kind: "link"` for every new link
preview card. Use `link-card` only to reproduce existing saved `link-card`
URLs, templates, or legacy workflows that depend on its `density` or `motion`
inputs.

Choose sibling tools instead when another format fits better:
- `card` (`kind: "link"`) for all new link preview tiles across 7 sizes.
- `quote-card` for quotations, speaker cards, citations and text motion.
- `quote` (Sales Quote) for priced line-item estimates.
- `pricing-table` for multi-tier plan comparisons.
- `scorecard` for scored criteria with progress bars.
- `brief` for one-page Markdown memos.

Read [the link-card workflow](skill/workflow.md) for migration mapping to
`card`, MCP/CLI/URL examples and gotchas. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## Key rules

- `url` is required and prints only the host name (no protocol, path, query,
  fragment, credentials, trailing dot, or leading `www.`).
- Nothing fetches the target page. Type `heading`, `body`, and `siteName`
  directly, and supply `image` or a Lolly URL Screenshot link for a thumbnail.
- Size uses `layout` (`og-horizontal`, `square`, `twitter-summary`), NOT
  `size`. Image placement uses `contentLayout` (`auto`, `split`, `stack`,
  `text`).
- `ground` defaults to `tint` (`tint`, `lead`, `ink`, `surface`), `style` to
  `classic`, `density` to `auto`, and `motion` to `none`.
- When migrating to `card`, set `kind: "link"`, rename `layout` to `size`, and
  pass `ground: "tint"` explicitly (`card` defaults to `surface`).
