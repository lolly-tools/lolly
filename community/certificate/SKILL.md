---
name: lolly-certificate
description: Generate completion, achievement, award, appreciation and participation certificates in eight styles, print or social sizes, video motion and CSV rosters using Certificate (certificate).
---

# Certificate (certificate)

Use `certificate` for single recognition sheets or CSV-driven rosters across
true print trims (A4, US Letter), social formats, slides and animated clips.
For business cards, letterhead, name badges or email signatures, use
`stationery` instead. For multi-row sales cards or shelf tickets, use
`battlecards`.

Read [the certificate workflow](skill/workflow.md) for `urlKey` aliases,
language limits, motion rules and roster CSV headers. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Set `certKind` (`k`): `completion`, `achievement`, `award`, `appreciation`,
  or `participation`. Note that `participation` keeps its title and citation in
  English even when `language` is non-English.
- Fill `firstname`, `lastname`, `awardtopic`, and `awarddate` (`YYYY-MM-DD`
  formats in full for the print language; plain strings such as `"Spring 2026"`
  pass through verbatim).
- Pick `style` (`st`): `classic`, `modern`, `minimal`, `celebration`,
  `sanctuary`, `engraved`, `editorial`, or `brutal`, paired with `pageSize`
  (`ps`) and optional `sealStyle` (`ss`: `crest`, `laurel`, `minimal`,
  `stamp`).
- Leave `presenter` empty to drop the signature column; leave `serial` empty to
  omit any reference code (the tool never invents one).
- Use `brandLogo: true` (default) with `logoStyle` (`lv`: `auto`, `colour`,
  `mono`) to pull the active design system logo, or set `false` to show only
  `company`.
- Use `motion` (`mo`: `none`, `fade`, `reveal`, `shimmer`, `confetti`) only for
  `mp4`, `webm`, `gif`, `apng` or `webp-anim` exports; PDF, print and still
  images always render the finished sheet.
