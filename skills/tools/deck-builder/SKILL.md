---
name: lolly-deck-builder
description: Make a slide deck whose slides belong together, in one of four designed looks or a layout of your own, and export PowerPoint, PDF or a moving deck with Deck (deck-builder).
---

# Deck

Use Deck (`deck-builder`) for slides that should look designed as a set, that
someone will finish by hand on the slide, or that need to move.

Read [the deck workflow](skill/workflow.md) for examples and checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Choose the right tool

| Need | Tool |
| --- | --- |
| Slides with a designed look, on-slide editing or motion | `deck-builder` |
| Many slides from one Markdown file, or a deck made in a batch | `deck-studio` |
| A document with pages, not slides | `doc-studio` |

## Rules

- Set `look` to `fields`, `editorial`, `blocks` or `spotlight`. `plain`, the
  default, keeps the simple layouts.
- Give each slide a `layout` that fits what it says: `title` and `section` to
  open, `mainpoint`, `bignum` or `quote` for one idea, `split`, `cols3` or
  `grid4` to compare. `auto` arranges Markdown for you.
- One idea on a slide. A slide on `auto` that still does not fit stops the
  export with a message, so shorten the text or split the slide.
- `transition: "match"` moves the look's colours from slide to slide. PowerPoint
  receives it as Morph with builds, and a PDF stays still.
- On the CLI write `--input.theme=`, because `--theme=` chooses a colourway.
- Colours, fonts and the logo come from the active design system. Do not set
  colours by hand unless the person asked for them.
- Put what the speaker says in `notes`. It goes to the PowerPoint notes pane and
  never appears on a slide.
- A deck holds up to 40 slides.

Describe the connected tool with `lolly_describe_tool` before sending inputs, and
check `warnings` and `notices` before delivery.
