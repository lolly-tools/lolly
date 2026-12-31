# Timezone workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `timezone` when confirming projection, motion,
or theme options. Pass `locations` as an array of row objects; order sets the
camera tour route.

```json
{
  "toolId": "timezone",
  "format": "svg",
  "inputs": {
    "heading": "Global release window",
    "eyebrow": "Engineering sync",
    "timeMode": "fixed",
    "eventTime": "2027-06-15T14:00",
    "referenceZone": "Europe/London",
    "ambiguity": "earlier",
    "eventMinutes": 60,
    "clockStyle": "24",
    "renderer": "vector",
    "projection": "equalEarth",
    "mapFit": "fit",
    "theme": "paper",
    "showConnections": true,
    "locations": [
      { "label": "London", "place": "London, GB", "spread": true },
      { "label": "New York", "place": "America/New_York", "spread": true },
      { "label": "Singapore", "place": "Asia/Singapore", "spread": true }
    ]
  }
}
```

Structured exports (`json`, `csv`, `md`, `ics`) come straight from hooks and
need no browser. Built-in tool templates are `around-the-world`,
`global-webinar`, `infrastructure-atlas`, `unfold-the-world`, and
`map-animation`.

Declared formats: `svg`, `png`, `pdf`, `webp`, `jpeg`, `webm`, `mp4`, `gif`,
`apng`, `webp-anim`, `json`, `csv`, `md`, `ics`.

## 2. Via local CLI

Pass `--input.theme=` on the CLI because `theme` sits in CLI `VALUE_FLAGS`
(bare `--theme=` selects a design-system colourway on `lolly run`). URLs accept
`theme=` directly.

```bash
lolly run timezone \
  --heading="Global launch" \
  --timeMode=fixed \
  --eventTime=2027-06-15T14:00 \
  --referenceZone=Europe/London \
  --renderer=vector \
  --projection=equalEarth \
  --mapFit=fit \
  --input.theme=paper \
  --locations='[{"label":"London","place":"London, GB","spread":true},{"label":"Tokyo","place":"Asia/Tokyo","spread":true}]' \
  --export=png \
  --output=launch-times.png
```

For loop animations (`motion` set to `tour`, `orbit`, or `unfold`), match
`--seconds=` to `duration` (`2` to `120`, default `12`):

```bash
lolly run timezone \
  --composition=map \
  --renderer=webgl \
  --projection=globe \
  --motion=orbit \
  --duration=12 \
  --seconds=12 \
  --export=mp4 \
  --output=globe-orbit.mp4
```

Use `--export=jpeg` (not `jpg`), `--export=md` (not `markdown`), and
`--export=ics` for the single-event UTC calendar file.

## 3. URL-only / small-model recipe

Editable link for framing, projection, theme, and fixed time (put large
`locations` arrays in MCP or CLI instead of query strings):

`/t/timezone?heading=Global+sync&timeMode=fixed&eventTime=2027-06-15T14%3A00&referenceZone=Europe%2FLondon&renderer=vector&projection=equalEarth&mapFit=fit&theme=midnight&view=15,22,0,1&motion=still`

Keep private site locations or unreleased event details out of public links.

## 4. Gotchas and verification checklist

1. **Vector vs WebGL tier:** `renderer: "vector"` uses Natural Earth 1:110m
   SVG paths and works without WebGL. `renderer: "webgl"` needs a browser tier
   with WebGL 2 for 1:50m detail, `unfold` blending (only active when
   `projection` is not `"globe"`), and camera `tilt` (`-65..65`). Missing WebGL
   falls back silently to vector. WebGL SVG and PDF outputs embed the map as a
   raster image while keeping typography vector.
2. **City resolution and coordinates:** City names resolve offline with no
   external geocoding. Ambiguous names fail unless one match in a different
   zone is at least 10x larger by population; add a country code (`London, GB`)
   or `timezone` override to disambiguate. Coordinates require **both**
   `longitude` (`-180..180`) and `latitude` (`-90..90`).
3. **Strict `beforeExport` failures:** Any invalid place, missing coordinate
   half, unknown IANA zone, malformed `eventTime`, or skipped spring DST wall
   time throws during export. `dataIcs` also returns an empty string on errors
   or missing `instant`.
4. **Live clocks refresh on export:** With `timeMode: "now"`, `beforeExport`
   updates the instant immediately before writing artwork or structured data.
   The day/night terminator is an approximate solar-declination illustration,
   and timezone polygons cover 419 simplified land regions (no ocean zones).
5. **Motion modes and `reveal`:** `tour`, `orbit`, and `unfold` are loops;
   match export duration to `duration`. `reveal` plays once and holds (cards
   in `artwork` mode, pins in `map` mode), using `stillPose` so still exports
   capture the completed artwork. Respect `composition: "map"` to hide cards
   and story text while preserving `locations` for pins and data exports.
6. **Verify before delivery:** Confirm format spelling (`jpeg`, `md`,
   `webp-anim`), verify DST offsets in `json`/`ics` (`.ics` holds one UTC
   `VEVENT` with local times in `DESCRIPTION`), and check label overlap when
   cities cluster tightly.
