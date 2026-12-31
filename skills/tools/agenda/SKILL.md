---
name: lolly-agenda
description: Turn one event programme into branded signage screens, printable PDFs, web pages, PowerPoint slides, video and .ics calendars using Agenda (agenda).
---

# Agenda (agenda)

Use `agenda` whenever one schedule needs multiple coordinated outputs:
printable PDF/CMYK PDF, signage screens, interactive HTML, editable or animated
PPTX, MP4/WebM video, and `.ics` calendar exports. For a single meeting invite,
use `calendar-ics` instead.

Read [the agenda workflow](skill/workflow.md) for layouts, `urlKey` aliases,
`clockMode` rules and verification checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `title`, `eventDay`, `tz`, and `sessions` (alias `ss`). Preserve
  existing Session IDs when revising an existing programme.
- Pick `layout` (alias `ly`): `overview`, `departures`, `board`, `spotlight`,
  `chapters`, or `rooms`, paired with `pageSize` (`screen-landscape`,
  `screen-portrait`, `a4-portrait`, `a4-landscape`, `a5-portrait`).
- Set `clockMode`: `snapshot` (frozen at `now`), `evergreen`, or `rehearsal`.
- Choose `pptxMode`: `editable` (native slides) or `animated`.
- Set `brandLogo: true` to use the active design system's declared logo; read
  `lolly://assets` before supplying `logo` or `backgroundImage`.
