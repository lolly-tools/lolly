---
name: lolly-dynamic-layout
description: Turn one message into a poster, banner, story, title card or magazine page that is worked out again for every size, in the active design system, with motion, using Dynamic Layout (dynamic-layout).
---

# Dynamic Layout

Use Dynamic Layout (`dynamic-layout`) when one message has to work in several
shapes: a poster, a wide banner, a phone story, a title card.

Read [the layout workflow](skill/workflow.md) for examples and checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Choose the right tool

| Need | Tool |
| --- | --- |
| One message, any size, still or moving | `dynamic-layout` |
| A set of matching social tiles | `card` |
| Somebody's words with a source | `quote-card` |
| Several slides | `deck-builder` |

## Rules

- Choose `arrangement` by what you have. `auto` picks one from the parts you
  supply; `poster` and `centred` suit few words, `picture`, `framed` and
  `layered` need a `bgImage`, and `editorial` carries longer text in `body`.
- Keep `heading` short. It is the line people read first.
- Leave out what you do not have. Empty parts take no space.
- `cta` starts as "Learn more" and holds up to 28 characters. Send an empty value
  when there is no button.
- `theme` is the background: `paper`, `tint`, `lead` or `ink`. The text colour is
  measured against it, so leave `fgColor` empty.
- On the CLI write `--input.theme=`, because `--theme=` chooses a colourway.
- To make a set, keep the inputs and change only the width and height.
- `motion` is `build`, `headline` or `rearrange`. Stills show the finished frame.

Describe the connected tool with `lolly_describe_tool` before sending inputs, and
check `warnings` and `notices` before delivery.
