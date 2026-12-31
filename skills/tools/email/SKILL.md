---
name: lolly-email
description: Design email window mock-ups or sendable table-based HTML newsletters, offers and announcements with plain-text and ZIP export using Email (email).
---

# Email (email)

Use `email` for two distinct jobs: a visual mail-window **mock-up** for slides
and docs (`kind: "mockup"`), or a **sendable** table-based HTML email with
plain-text fallback and ZIP bundle (`kind: "newsletter"`, `"offer"`, or
`"announcement"`).

Read [the email workflow](skill/workflow.md) for export formats, MCP/CLI/URL
examples and deliverability checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `kind` explicitly (`mockup`, `newsletter`, `offer`, `announcement`).
- Export `html` or `zip` for sending systems (ESP/CRM) and `txt` for plain-text
  fallback; export `png` / `pdf` / `svg` for slide mock-ups.
- Include `preheader`, `ctaLabel` + `ctaUrl`, `organisation`, `address`, and
  `unsubscribe` (or `senderManaged: true` if your ESP injects the link).
- Pick `headerMode` (`logo`, `image`, or `none`) and read `lolly://assets`
  before setting `headerAsset`.
- Keep copy scannable and never fabricate legal disclaimers or unsubscribe URLs.
