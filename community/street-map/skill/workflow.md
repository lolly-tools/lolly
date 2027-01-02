# Street Map workflow

For a branded map, set `useColourway: true`. The active colourway supplies
the paper, ink, water, parks and route. Set it to false to return to your
theme and individual colours without losing the saved view.

Choose **Full map** (`mapStyle: "full"`) for coloured water. **Cut water**
(`"cutout"`) cuts seas, lakes and rivers with mapped banks out of the land,
parks and buildings. Bridges and routes can still cross the water. Thin
streams recorded as lines are omitted. **Land only** (`"land"`) gives you
one compound path, including islands, without the frame or streets. The
credit stays separate. Keep the credit on or place attribution beside the map.
Choose **Land colour** (`background`) for the fill. Both cut styles use
the theme's land colour if the fill is transparent. Use SVG to edit the
coastline or PNG to place the cutout over a photo.

For motion, choose `motion: "glide"` to travel across the saved area or
`motion: "layers"` to reveal the inks in order. One loop fills the clip
(six seconds by default). Export MP4, WebM, GIF, APNG or animated WebP.
`"still"` is the default. SVG, PDF and still images always show the finished
map. Motion needs no additional tiles.

## 1. Via MCP (`lolly_render`)

Offline starter city with built-in theme palette:

```json
{
  "toolId": "street-map",
  "format": "svg",
  "inputs": {
    "city": "London",
    "theme": "sanctuary",
    "frame": "matted",
    "roadColor": "",
    "waterColor": "",
    "background": "",
    "showScale": true,
    "showCompass": true,
    "showCredit": true
  }
}
```

City with GPX route overlay:

```json
{
  "toolId": "street-map",
  "format": "svg",
  "inputs": {
    "city": "Nuremberg",
    "theme": "light",
    "roadColor": "#cfc7ba",
    "waterColor": "#bcd6e8",
    "background": "#faf7f2",
    "routeColor": "{color.semantic.primary}",
    "routeWidth": 4,
    "route": "<?xml version=\"1.0\"?><gpx version=\"1.1\"><trk><trkseg><trkpt lat=\"49.4530\" lon=\"11.0740\"/><trkpt lat=\"49.4547\" lon=\"11.0764\"/></trkseg></trk></gpx>"
  }
}
```

Declared formats (`900x900` canvas): `svg`, `penpot`, `emf`, `dxf`, `pdf`,
`pdf-cmyk`, `png`, `jpg`, `webp`, `avif`, `tiff`, `eps`.

## 2. Via local CLI

```bash
lolly run street-map \
  --city="Berlin" \
  --theme=nordic \
  --frame=medallion \
  --roadColor="" \
  --waterColor="" \
  --background="" \
  --showCoordinates=true \
  --showScale=true \
  --export=svg \
  --output=berlin.svg
```

No input ID on `street-map` collides with reserved CLI flags, and there are
no `urlKey` aliases. Rendering requires a browser-tier environment because
`template.html` loads `/tools/street-map/lib/map.js` and waits for
`tool:ready`.

## 3. URL-only / small-model recipe

`/t/street-map?city=Paris&theme=light&frame=poster&roadColor=&waterColor=&background=&showScale=true&showCompass=true`

Pass decimal coordinates (`"48.8584, 2.2945"`) in `city` for places outside
the offline city list (`|lat| <= 85`, `|lon| <= 180`). Avoid placing private
GPX tracks (such as home-anchored running routes) in public URL query strings.

## 4. Gotchas and verification checklist

1. **Offline starter coverage**: Amsterdam, Berlin, Brisbane, Cape Town,
   London, New York, Nuremberg, Paris, São Paulo, Singapore, Sydney, and Tokyo
   ship roads and water for roughly `1100` m from center. The Noosa coast
   poster has its own offline area at tile zoom 13, including parks. Keep
   its saved framing. Outside that area and zoom level, zooming out below
   `view.k = 0.3`, panning outside starter coverage, choosing any other city,
   or enabling `showBuildings`, `showParks`, or `showRail` fetches vector tiles
   from `https://tiles.openfreemap.org` (cached in IndexedDB, up to 1500 tiles,
   4 parallel requests, max 64 tiles per view).
2. **Network failures**: unrecognized `city` values or unreachable tiles emit
   `tool:failed` rather than silently substituting another city.
3. **Full map background**: `transparentBg` defaults to `false`. Turning
   the toggle on (`transparentBg: true`) overrides `background` and clears the
   map opening, outer mat (`matted`, `poster`, `medallion`), and root
   background so alpha-supporting formats (SVG, PNG, WebP) keep transparency,
   while the `poster` title band, compass, scale bar, and label cards stay
   opaque for readability. With `transparentBg: false`, the default
   `background: "transparent"` leaves the `bleed` base `<rect>` transparent
   while keeping the framed mat and opening opaque using the theme palette.
4. **Theme colours vs design-system defaults**: `roadColor` and `waterColor`
   default to `{color.semantic.primary}` and `{color.semantic.secondary}`. Pass
   empty strings (`""`) to let a theme's built-in palette show through.
   `blueprint` and `poster` also derive contrast-checked palettes from active
   design-system tokens inside `hooks.js`.
5. **Title and labels**: `showTitle` affects only `frame: "bleed"`; `matted`,
   `poster`, and `medallion` always render the title. Empty `heading` uses the
   city name; empty `subheading` shows coordinates only when
   `showCoordinates: true`.
6. **GPX parsing limits**: `hooks.js` parses GPX by regex (no DOMParser).
   Tracks downsample to `1500` total points and `<wpt>` dots cap at `200`;
   invalid segments or coordinates surface `routeWarning`. Setting `view`
   (`"zoom,x,y,width,height"`) overrides automatic route framing.
7. **Attribution**: keep `showCredit: true` so exports embed OpenStreetMap (and
   OpenFreeMap / OpenMapTiles when tiles load) credit inside the SVG/image.
8. **Verify visually**: inspect road/water weight balance (`majorRoadWeight`,
   `minorRoadWeight`, `waterWeight`), route contrast, credit readability, and
   whether `view` clipped part of a GPX track.
