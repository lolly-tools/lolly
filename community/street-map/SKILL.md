---
name: lolly-street-map
description: Generate clean vector street maps of any city or coordinate pair, with optional GPX routes, 8 themes, and 4 frames using Street Map (street-map).
---

# Street Map (street-map)

Use `street-map` to produce crisp vector city maps (`svg`, `pdf`, `eps`, `dxf`,
`emf`, or raster formats) from built-in city data or OpenFreeMap vector tiles,
with optional GPX tracks and waypoints.

Read [the street-map workflow](skill/workflow.md) for the 12 offline cities,
network and privacy limits, `transparentBg` behavior, and GPX rules. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Clean street, water, building, park, rail, or GPX route map | `street-map` |
| Arrows, pins, callouts, or highlights drawn over an exported map image | `annotate` |
| Multi-element event flyer, venue card, or poster combining a map with logos and copy | `design` |

## Key rules

- **12 starter cities work offline** (roads and water only, ~1100 m from
  center): Amsterdam, Berlin, Brisbane, Cape Town, London, New York, Nuremberg,
  Paris, São Paulo, Singapore, Sydney, Tokyo.
- The **Noosa coast** poster also ships offline, including parks. Keep its
  saved view. Entering Noosa alone opens a closer view that needs other tiles.
- Choose `mapStyle: "cutout"` for transparent water with streets or
  `mapStyle: "land"` for one editable land path. Use SVG to keep the vectors.
- **Network and privacy**: other cities, coordinates, zoomed-out views, or
  enabling `showBuildings`, `showParks`, or `showRail` download tiles from
  `https://tiles.openfreemap.org` (which sees the requested area and IP).
- **Not browser-free**: rendering loads `lib/map.js` in a DOM environment and
  waits for the `tool:ready` signal.
- Keep `showCredit: true` so exports carry required OpenStreetMap attribution;
  turn it off only when crediting OpenStreetMap beside the map.
- Set `useColourway: true` to recolour all layers from the active design
  system. Switch off to restore custom colours. To use the theme alone,
  clear `roadColor`, `waterColor` and `background`.
- Choose `motion: "glide"` or `"layers"` for a video or animated image.
  Still exports keep the complete map and the saved framing.
- `transparentBg: true` overrides `background` and clears the map opening,
  outer mat (`matted`, `poster`, `medallion`), and root background while
  keeping the poster title band, compass, scale bar, and label cards opaque.
