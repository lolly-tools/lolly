---
name: lolly-week
description: Turn a table of weekly events into a branded timetable or agenda graphic showing busy, proposed, declined, tentative and booked slots using Week (week).
---

# Week (week)

Use `week` to visualize one week of availability, sprint blocks, or scheduling
proposals (`busy`, `proposed`, `declined`, `tentative`, `booked`) as a slide
graphic, PDF, portable HTML page, or short reveal video.

Choose a sibling tool when the job differs:

- `calendar-ics` creates RFC-valid `.ics` calendar invites and monthly grid or
  list graphics (use `calendar-ics` whenever recipients need an importable
  invite).
- `agenda` turns a multi-track event programme into signage screens, editable
  PPTX, PDFs, HTML and `.ics` calendars.
- `timezone` compares a scheduled moment across multiple global cities and
  timezones (replaces deprecated `meeting-planner`).

Read [the week workflow](skill/workflow.md) for table parsing rules, `weekOf`
date filtering, time syntax and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Put rows in `events` (`urlKey`: `t`) with columns `Day`, `Start`, `End`,
  `Title`, and `Status`. `hooks.js` caps input at the first **80 rows**.
- Use day names (`Mon`-`Sun`), numbers `1`-`7` (`1` is Monday), or ISO dates
  (`YYYY-MM-DD`). When `weekOf` is set, ISO-dated rows outside that
  Monday-to-Sunday week are silently dropped.
- Valid `Status` values are `busy`, `proposed`, `declined`, `tentative`, and
  `booked` (first word only, case-insensitive; unknown values become `busy`).
- Set `days` (`"5"` for Mon-Fri or `"7"` for whole week) plus `fromHour`
  (`0`-`23`) and `toHour` (`1`-`24`) so events stay inside the visible window.
- Pick `layout` (`auto` timetable grid or `agenda` vertical day list), `style`
  (`classic`, `sanctuary`, `swiss`, `editorial`, `bold`, `minimal`), and
  `orientation` (`landscape`, `portrait`, `wide`).
