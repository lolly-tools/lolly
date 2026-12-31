# Week workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "week",
  "format": "png",
  "inputs": {
    "heading": "Sprint 14",
    "subheading": "Core platform team",
    "weekOf": "2026-11-02",
    "days": "5",
    "fromHour": 9,
    "toHour": 17,
    "style": "swiss",
    "ground": "tint",
    "layout": "auto",
    "orientation": "landscape",
    "motion": "none",
    "events": {
      "columns": ["Day", "Start", "End", "Title", "Status"],
      "rows": [
        ["Mon", "9:30", "11:00", "Sprint planning", "booked"],
        ["Tue", "10:00", "11:30", "API architecture review", "busy"],
        ["Tue", "14:00", "15:00", "Bug triage", "tentative"],
        ["Wed", "13:00", "15:00", "Focus block", "busy"],
        ["Thu", "11:00", "12:00", "Cross-team sync", "proposed"],
        ["Fri", "14:00", "15:30", "Demo and retro", "booked"]
      ]
    }
  }
}
```

Use `"format": "html"` for portable interactive output, `"pdf"` for print, or
`"mp4"` / `"webm"` / `"gif"` with `"motion": "fade"` or `"rise"` (manifest
default clip length is `4` seconds).

Declared formats: `png`, `svg`, `pdf`, `jpeg`, `webp`, `mp4`, `webm`, `gif`,
`html`.

## 2. Via local CLI

No input id or `urlKey` collides with reserved CLI flags. Pass flags directly.

```bash
lolly run week \
  --heading="Sprint 14" \
  --subheading="Core platform team" \
  --weekOf=2026-11-02 \
  --days=5 \
  --fromHour=9 \
  --toHour=17 \
  --style=swiss \
  --ground=tint \
  --layout=auto \
  --events='{"columns":["Day","Start","End","Title","Status"],"rows":[["Mon","9:30","11:00","Sprint planning","booked"],["Thu","11:00","12:00","Cross-team sync","proposed"]]}' \
  --export=svg \
  --output=sprint-14.svg
```

## 3. URL-only / small-model recipe

Editable link (`t` is the `urlKey` alias for `events`; pass large tables via
MCP or CLI instead of query strings):

`/t/week?heading=Sprint+14&subheading=Core+platform+team&weekOf=2026-11-02&days=5&fromHour=9&toHour=17&style=swiss&layout=agenda&orientation=landscape`

Keep private calendar titles and attendee schedules out of public URLs.

## 4. Gotchas and verification checklist

1. **Header matching and 80-row cap:** `columnsOf()` matches headers
   case-insensitively (`day|date|weekday`, `start|from|begins?`,
   `end|to|until|ends?`, `title|event|what|subject|name`,
   `status|kind|type|state`) with positional fallbacks 0-4. Rows after the
   first **80** are silently dropped.
2. **`weekOf` filters ISO-dated rows:** When `weekOf` (`YYYY-MM-DD`) is set,
   the Monday-to-Sunday window of that week is computed. ISO dates outside that
   7-day range are silently dropped. Named days (`Mon`, `Thursday`) and
   numbers `1`-`7` (`1` = Monday) ignore `weekOf` filtering. With `days: "5"`,
   weekend rows (`Sat`/`Sun`, index 5/6) are dropped.
3. **Time parsing and silent fallbacks:** `Start` and `End` accept `10:00`,
   `9.30`, `14h`, `10`, `2pm`, or `12am` (`24:00` allowed). Missing, invalid, or
   `End <= Start` times silently default to a **1-hour** block (`start + 1`).
   Events completely outside `[fromHour, toHour]` are dropped; overlapping
   events clamp to the visible edges.
4. **Status normalization and header badge:** Only the first
   whitespace-separated word of `Status` is read (lowercased). Unknown or blank
   values default to `busy` (which prints no status label). The first `booked`
   event in day order populates the top-right `bookedText` badge.
5. **No `.ics` output:** `week` exports visual graphics, HTML and video only.
   Route importable calendar invites to `calendar-ics` or `agenda`.
6. **Orientation dimensions:** `landscape` is `1600 x 1000 px`, `portrait` is
   `1000 x 1414 px`, and `wide` is `2400 x 800 px`. `toHour` is clamped to at
   least `fromHour + 1`.
7. **Verify before delivery:** Confirm every intended event appears inside
   `fromHour`-`toHour` and `days`, check the `booked` badge matches the right
   slot, and inspect crowded slots for clipping (switch `layout` to `agenda` or
   raise `density` to `compact`).
