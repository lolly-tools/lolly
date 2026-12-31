---
name: lolly-meeting-planner
description: Legacy deprecated world-clock and meeting map tool (meeting-planner). Route new work to timezone; use this skill only to maintain existing meeting-planner links.
---

# Meeting Planner (meeting-planner) - Deprecated

`meeting-planner` is **deprecated** (`listed: false`, `replacedBy: "timezone"`).
For any new global meeting graphic, timezone map, animated tour, or schedule
export, **use `timezone` instead**. Only use `meeting-planner` when reproducing
or editing an existing saved link or slot.

Choose the current sibling tool by task:

- `timezone` (direct replacement): vector atlas or WebGL globe, IANA timezone
  identifiers, configurable `eventMinutes`, `referenceZone`, DST `ambiguity`,
  camera tours, and `json`/`csv`/`md`/`ics` exports.
- `calendar-ics`: RFC-valid `.ics` invites with explicit `meetingEndTime`,
  `allDay`, and `reminder`.
- `week`: one week of busy, proposed, declined, tentative and booked slots.
- `agenda`: multi-session event programmes with screens, PPTX and `.ics`.

Read [the meeting-planner workflow](skill/workflow.md) for legacy input rules,
geocoding caveats and migration tips. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Always set `meetingTime` explicitly (`YYYY-MM-DDTHH:mm`); leaving it empty
  computes tomorrow at 10:00 local time dynamically.
- Remember that `city` and every `people[].city` call the external
  `geocoding-api.open-meteo.com` service at runtime to resolve coordinates and
  timezones (cached in browser `localStorage`).
- Do not rely on `meeting-planner` `.ics` export for custom durations or
  attendee lists: `template.ics` hardcodes `DURATION:PT1H` and omits `people`.
- `mapZoom` accepts either URL-encoded (`%2C`) or literal comma strings
  (`"2.25,-348.76,-147.81"`); clear `mapZoom` to reset to the default view.
