---
name: lolly-icon
description: Create a favicon, app icon, maskable or monochrome tile, 1200x630 social card, or full PWA icon kit zip with manifest.json using Icon (icon).
---

# Icon (icon)

`icon` builds square `512x512` favicons and app icons (`ico`, `png`, `svg`,
`penpot`, `webp`), a `1200x630` social card (`variant: "og"`), or a complete
PWA kit archive (`zip`) containing multi-size assets and `manifest.json`.

Read [the Icon workflow](skill/workflow.md) for kit contents, `compose`
requirements, export sizing rules and verification checks. Read
[the actual input definitions](reference/inputs.json) for all fields and
defaults.

## When to use vs siblings

| Need | Tool |
| --- | --- |
| Design a new favicon, app badge, maskable/monochrome icon, social card or PWA zip kit | `icon` |
| Convert an existing catalog asset ID or Lolly tool link to another format/size | `asset-export` |

## Key rules

- **Format `zip` requires `compose`:** `exportStill` invokes
  `host.compose.render` once per kit member (7 nested renders by default, 5 when
  both `maskable` and `monochrome` are `false`) inside a `10`-second budget.
- **No password on kit zips:** `zip` exports are stored uncompressed (`method 0`)
  and fail if a `password` or `strongPassword` option is passed.
- **Social card auto-sizing:** exporting `variant: "og"` alone (not `zip`) at
  default square `px` dimensions automatically resizes output to `1200x630`.
  Its card ground uses `color` (label colour) and text uses `background`.
- **Transparent outer corners:** `beforeExport` forces transparent canvas
  backgrounds for `ico`, `png` and `webp` so `rounded` and `circle` tiles carry
  no white box corners.
- **Label auto-fit:** `text` holds up to `8` characters (up to ~4 reads best at
  `16` px) and supports static monospace weights `600`, `700` and `800` only.
- **Browser rendering needed:** there is no `browser-free.json`; CSS container
  units (`cqmin`, `cqh`) and SVG `feColorMatrix` monochrome filtering depend on
  browser layout.
