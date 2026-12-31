---
name: lolly-calendar-ics
description: Create RFC-valid .ics calendar invites and styled monthly or list calendar graphics (PDF/PNG/SVG) using Calendar (calendar-ics).
---

# Calendar (calendar-ics)

Use `calendar-ics` to generate downloadable `.ics` invites alongside styled
monthly grid or event list graphics (`png`, `svg`, `pdf`, `jpg`, `webp`). For
full multi-track conference programmes with screens, PPTX and web pages, use
`agenda` instead.

Read [the calendar workflow](skill/workflow.md) for date formats, MCP/CLI/URL
examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `meetingTime` explicitly (and `meetingEndTime` or `allDay: true`);
  leaving `meetingTime` empty defaults to the build date.
- Set `view`: `list` (single/few events) or `month` (set `month` as `YYYY-MM`,
  `weekStart`, and `events` rows).
- Use `reminder` (`none`, `5`, `10`, `15`, `30`, `60`, etc.) only when asked.
- Verify timezone assumptions and exact dates in the exported `.ics` before
  sharing an invite.
