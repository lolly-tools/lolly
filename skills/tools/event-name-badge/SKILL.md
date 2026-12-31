---
name: lolly-event-name-badge
description: Make conference badges and their backs, staff and visitor passes, door signs and moving speaker cards from one set of details, in the active design system.
---

# Badges

Use Badges (`event-name-badge`) when someone needs a name to read across a room:
a conference badge, a visitor pass, a staff card, a sign for a door, or a social
card that says who is speaking.

Read [the badge workflow](skill/workflow.md) for examples and checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Choose the piece

| Need | Set |
| --- | --- |
| A badge, pass or staff card | `piece: "badge"` |
| The back of a badge | `piece: "badge"`, `side: "back"`, with `backText` and `details` |
| A sign for a room or a door | `piece: "door"` |
| A card for social posts | `piece: "speaker"`, with `talk` and `place` |

## Rules

- Ask for the size of the badge holder before setting `size`. Several sizes look
  alike on a screen and do not fit the same holder.
- Set `status` for every person. The role shows as a word as well as a colour,
  so leave `roleColor` empty unless the event has a colour of its own.
- Set `hole` when the badge hangs from a lanyard, so nothing important is
  punched out.
- Set `showQr: true` only with a `url` that opens the right page.
- `arrive: "build"` makes the speaker card move. Export `mp4`, `webm` or `gif`.
- Export `pdf-cmyk` for a print shop and `pdf` for an office printer.
- Keep names and other personal details out of public links. For a list of
  people, use the CLI or MCP with a private file.

Describe the connected tool with `lolly_describe_tool` before sending inputs, and
check `warnings` and `notices` before delivery.
