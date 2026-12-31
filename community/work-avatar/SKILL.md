---
name: lolly-work-avatar
description: Create a round campaign profile photo with optional photo treatments and curved ring text using Work Avatar (work-avatar).
---

# Work Avatar (work-avatar)

Use `work-avatar` to build a square (`1200x1200`) circular profile avatar with
a colour treatment and curved ring text outlined as real vector paths in the
active design system's type.

Read [the work-avatar workflow](skill/workflow.md) for ring styles, CLI flags,
photo treatment controls, and social upload checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Round headshot with a campaign ring, hashtag arc, or photo treatment | `work-avatar` |
| Screenshot inside a browser, phone, or laptop frame | `frame` |
| Multi-element speaker card or banner with extra logos and copy | `design` |

## Key rules

- On the CLI, pass **`--input.text=`** for ring text (`text` is listed in CLI
  `VALUE_FLAGS`, though not in URL-mode `RESERVED`).
- Keep `ringStyle` set to a visible style (`arc`, `half`, `full`, `double`,
  `dashed`, or `pill`); `ringStyle: "none"` hides both the ring and the text.
- Keep `transparentBg` off and set a solid `bgColor` for LinkedIn uploads,
  because LinkedIn flattens transparency. Keep `margin` at `3`% or above so
  circular platform crops do not clip the ring.
- `text` is capped at **60 characters**. Heart symbols are drawn as vector
  paths automatically; other emoji or missing glyphs switch to live `<textPath>`.
- Local headshot uploads do not travel inside plain share links; send a share
  link template so teammates can upload their own photo.
- `ringFade` only feathers `arc` and `half` open rings (`full`, `double`,
  `dashed`, and `pill` ignore fade).
