# Flow Chart workflow

`org-chart` is deprecated (`replacedBy: "design"`, `listed: false`). For new
hierarchies or flowcharts, route to `diagram-builder` (structured sources such
as text, ASCII, Mermaid, DOT, Pikchr, or CSV/TSV) or `design` (open canvas).
Use this workflow only for existing `org-chart` documents and `?bx=` links.

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "org-chart",
  "format": "svg",
  "inputs": {
    "background": "{color.semantic.surface}",
    "boxes": [
      {
        "id": "lead",
        "kind": "card",
        "layout": "row",
        "x": 620,
        "y": 120,
        "w": 360,
        "h": 130,
        "shape": "rounded",
        "radius": 18,
        "bg": "{color.semantic.primary}",
        "fg": "{color.semantic.on-primary}",
        "accent": "{color.semantic.secondary}",
        "text": "Alex Rivera\n{w400|Director}",
        "fontSize": 28,
        "align": "left",
        "valign": "middle",
        "weight": "500"
      },
      {
        "id": "team",
        "kind": "card",
        "layout": "icon",
        "x": 620,
        "y": 420,
        "w": 360,
        "h": 116,
        "shape": "rounded",
        "radius": 14,
        "bg": "{color.semantic.surface}",
        "fg": "{color.semantic.text}",
        "accent": "{color.semantic.secondary}",
        "text": "Platform\n{w400|Core services}",
        "fontSize": 26,
        "align": "left",
        "valign": "middle",
        "weight": "500"
      },
      {
        "id": "ln1",
        "kind": "path",
        "layout": "plain",
        "shape": "rect",
        "x": 800,
        "y": 250,
        "w": 1,
        "h": 170,
        "bg": "",
        "path": "1!line!0_0!0_0!1",
        "stroke": "{color.semantic.secondary}",
        "strokeW": 3.5,
        "strokeCap": "round",
        "strokeJoin": "round",
        "strokeDash": "",
        "headStart": "none",
        "headEnd": "open",
        "bindStart": "lead",
        "bindEnd": "team",
        "route": "elbow"
      }
    ]
  }
}
```

Declared formats (`1600x1000` canvas): `png`, `svg`, `penpot`, `pdf`, `jpg`,
`webp`, `avif`, `tiff`, `emf`, `pdf-cmyk`, `pptx`.

## 2. Via local CLI

Keep `boxes` in a JSON file rather than stuffing arrays onto argv:

```bash
lolly run org-chart --inputs=chart.json --export=svg --output=chart.svg
lolly run org-chart --inputs=chart.json --export=png --output=chart.png
```

No input ID or `urlKey` on `org-chart` collides with reserved CLI flags
(`boxes` carries `urlKey: "bx"`).

## 3. URL-only / small-model recipe

Only tiny updates fit reliably in URL query strings, using `bx` for `boxes`.
Avoid hand-writing complex `path` geometry in URLs:

`/t/org-chart?background=%23ffffff`

For new diagrams expressed in short text or URLs, switch to `diagram-builder`
or `design` instead of building a fresh `org-chart` URL.

## 4. Gotchas and verification checklist

1. **Deprecation status**: `org-chart` is marked `deprecated: true`,
   `listed: false`, and `replacedBy: "design"`. Tell the user when migrating
   to `design` or `diagram-builder` makes sense.
2. **Flat `boxes` schema**: there is no active `connectors` input. Connectors
   are `kind: "path"` rows in `boxes` with `bindStart`/`bindEnd` naming card
   `id` values. Rotation (`rot`) is ignored on bound paths, and a half-bound
   path whose free end cannot be decoded is omitted.
3. **Rich text and initials**: card `text` supports `**bold**`, `*italic*`,
   `_italic_`, list prefixes (`-`, `*`, `1.`), and `{#hex w400 mono u s|...}`
   spans. Without an `image`, the first line supplies up to two avatar
   initials.
4. **Connector routing and styles**: `route` accepts `""` (auto), `straight`,
   `elbow`, `elbow-v`, `elbow-h`, `elbow-src`, `elbow-tgt`, `curved`,
   `curved-v`, `curved-h`, `arc`, `arc-wide`, `arc-flip`, and `arc-flip-wide`.
   Heads (`headStart`/`headEnd`) are `none`, `triangle`, `open`, `circle`,
   `diamond`, and `bar`. `strokeDash` uses keywords (`""`, `dashed`, `dotted`),
   never numeric arrays. Bound connector `strokeW` is clamped to `0.5`-`20`.
5. **Font roles**: check `reference/inputs.json` for legacy `font` option
   values; hooks map them to the active design system's sans and mono roles.
6. **Raster-faithful effects**: `shadow` (`box`, `text`, `content`) and `blend`
   modes flatten in SVG/PDF vector exports; inspect the final delivered format.
7. **Verify visually**: check card overlap, clipped multi-line labels, dangling
   connectors, missing card photos (local uploads drop out of plain share
   links), and legibility of initials against `accent`.
