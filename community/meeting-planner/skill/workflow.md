# Meeting Planner workflow (legacy, deprecated)

Use `timezone` for all new work. The recipes below exist only for maintaining
or converting existing `meeting-planner` links and saved instances.

## 1. Via MCP (`lolly_render`)

Prefer migrating the request to `toolId: "timezone"` (map `city` to
`referenceZone`, `meetingTime` to `eventTime` with `timeMode: "fixed"`, and
`people` to `locations`). If reproducing an existing `meeting-planner` call:

```json
{
  "toolId": "meeting-planner",
  "format": "ics",
  "inputs": {
    "eventName": "Global Sync",
    "city": "London",
    "meetingTime": "2027-02-10T10:00",
    "liveClock": false,
    "theme": "brand",
    "layout": "landscape",
    "projection": "geoOrthographic",
    "mapZoom": "",
    "people": [
      { "name": "Ana Kovac", "city": "Berlin" },
      { "name": "Sam Patel", "city": "Singapore" }
    ]
  }
}
```

Declared formats: `png`, `jpeg`, `svg`, `penpot`, `ics`, `json`, `pdf`, `webp`,
`csv`. Only `template.html` and `template.ics` exist in the tool folder; no
dedicated `template.json` or `template.csv` file ships with this tool.

## 2. Via local CLI

No input id collides with reserved CLI flags. Pass flags directly.

```bash
lolly run meeting-planner \
  --eventName="Global Sync" \
  --city="London" \
  --meetingTime="2027-02-10T10:00" \
  --theme=brand \
  --projection=geoNaturalEarth1 \
  --mapZoom="" \
  --people='[{"name":"Ana Kovac","city":"Berlin"},{"name":"Sam Patel","city":"Singapore"}]' \
  --export=ics \
  --output=global-sync.ics
```

Headless CLI exports cannot perform interactive D3 map rendering without a
browser environment and network geocoding cache; verify visual outputs in
`timezone` or the web shell.

## 3. URL-only / small-model recipe

Editable legacy link (no `urlKey` aliases exist; use full input ids):

`/t/meeting-planner?eventName=Global+Sync&city=London&meetingTime=2027-02-10T10%3A00&theme=brand&layout=landscape&projection=geoOrthographic&mapZoom=`

Never place private attendee names or confidential meeting titles in public
URLs.

## 4. Gotchas and verification checklist

1. **Deprecated and unlisted:** `tool.json` marks `meeting-planner` with
   `"deprecated": true`, `"listed": false`, and `"replacedBy": "timezone"`.
   Flag migration to `timezone` whenever updating a saved workflow.
2. **External geocoding dependency:** `city` (default `"Nuremberg"`) and every
   entry in `people[].city` send the city name to
   `https://geocoding-api.open-meteo.com/v1/search` and cache results in
   browser `localStorage.__mpGeoCacheV1`. Offline shells or environments
   without prior cache entries cannot resolve city timezones.
3. **Hardcoded `.ics` duration and omitted attendees:** `template.ics` always
   writes `DURATION:PT1H` (1 hour) and never emits `ATTENDEE` lines from
   `people`. `SUMMARY` falls back to `"Team Meeting"`. Use `calendar-ics` or
   `timezone` when real duration or richer exports are needed.
4. **Dynamic empty `meetingTime`:** Leaving `meetingTime` blank defaults to
   tomorrow at `10:00` local time, breaking reproducibility. Always pass an
   explicit `YYYY-MM-DDTHH:mm` string.
5. **`mapZoom` encoding:** `tool.json` defaults `mapZoom` to
   `"2.2511%2C-348.76%2C-147.81"`. `template.html` URL-decodes `mapZoom` before
   splitting on commas and ignores empty or malformed entries, so both `%2C` and
   literal comma strings work. Clear `mapZoom` to reset to the default view.
6. **Manifest vs hook defaults:** `theme` (`"brand"`) and `projection`
   (`"geoOrthographic"`) match between `tool.json` and `hooks.js`. When inputs
   are omitted in direct hook calls, `showGraticule` and `showBorders` still
   fall back to `true` (unlike `tool.json`'s `false`). Note `theme: "green"` is
   labelled `"Design system"`.
7. **`layout: "square"` padding quirk:** Square layout applies hardcoded
   `padding: 0 420px`, sized for a 1920 px stage width, which crushes narrow
   viewports.
8. **Verify before delivery:** Confirm `meetingTime` and host `city` timezone,
   inspect `DURATION` and `LOCATION` in `.ics` output, and confirm whether
   switching to `timezone` satisfies the request better.
