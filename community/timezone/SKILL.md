---
name: lolly-timezone
description: Turn cities and IANA timezones into vector atlases, WebGL globes, camera-tour videos and JSON/CSV/Markdown/ICS schedules using Timezone (timezone).
---

# Timezone (timezone)

Use `timezone` to map global places and local times onto a vector atlas or
WebGL globe, animate tours, orbits, globe-to-map unfolds, or sequential time
reveals, and export `json`, `csv`, `md`, or a single UTC `.ics` event.

Choose a sibling tool when the job differs:

- `meeting-planner` is the deprecated predecessor; route all new global clock
  and timezone map work to `timezone` instead.
- `week` draws one week of busy, proposed, declined, tentative, and booked
  calendar slots rather than world local times.
- `calendar-ics` builds RFC-valid `.ics` invites with explicit end times,
  all-day flags, and reminders, plus monthly or list calendar graphics.
- `agenda` produces multi-track conference programmes with screens and PPTX.

Read [the timezone workflow](skill/workflow.md) for renderer trade-offs,
DST rules, CLI `--input.theme=` usage, and MCP/CLI/URL examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Supply `locations` rows (`place`, optional `label`, `timezone`, `annotation`,
  `color`, `spread`, `longitude`, `latitude`). Default in `tool.json` is
  `[{ "place": "London, GB" }]`. Unknown places or one-sided coordinates fail
  `beforeExport`.
- For fixed instants, set `timeMode: "fixed"`, `eventTime`
  (`YYYY-MM-DDTHH:mm`), and `referenceZone` (city or IANA zone; defaults to
  `UTC`). Choose `ambiguity: "earlier"` or `"later"` for repeated autumn hours;
  skipped spring DST times throw an error.
- Choose `renderer: "vector"` (default, pure SVG paths, works without WebGL)
  or `renderer: "webgl"` (50m geography, required for `unfold` blending and
  `tilt`). WebGL SVG/PDF embeds the map as a raster image.
- On the local CLI, pass `--input.theme=` (`midnight`, `paper`, `brand`,
  `minimal`) because bare `--theme=` is in CLI `VALUE_FLAGS`.
- Use exact format spellings: `jpeg` (not `jpg`), `webp-anim`, `md` (not
  `markdown`), plus `svg`, `png`, `pdf`, `webp`, `webm`, `mp4`, `gif`, `apng`,
  `json`, `csv`, and `ics`.
