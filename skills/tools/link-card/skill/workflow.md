# Link Card workflow (deprecated)

Prefer `card` with `kind: "link"` for all new link previews. Keep `link-card`
only for existing saved links or legacy `density`/`motion` configurations.

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "link-card",
  "format": "png",
  "inputs": {
    "url": "https://example.com/notes/quiet-interfaces",
    "siteName": "Atlas Field",
    "heading": "Quiet interfaces do more with less",
    "body": "Fewer controls, clearer defaults, and steady contrast.",
    "layout": "og-horizontal",
    "style": "editorial",
    "ground": "tint",
    "density": "auto",
    "contentLayout": "auto",
    "brandLogo": true
  }
}
```

Supported formats: `png`, `jpg`, `webp`, `svg`, `penpot`, `pdf`, `avif`,
`tiff`, `mp4`, `webm`, `gif`, `html`. JPEG export uses `jpg` (not `jpeg`).
Motion (`none`, `fade`, `rise`) animates video outputs (4-second default clip);
still exports always show the complete card.

## 2. Via local CLI

```bash
lolly run link-card \
  --url="https://example.com/notes/quiet-interfaces" \
  --siteName="Atlas Field" \
  --heading="Quiet interfaces do more with less" \
  --body="Fewer controls, clearer defaults." \
  --layout=og-horizontal \
  --style=classic \
  --ground=tint \
  --export=png \
  --output=link-card.png
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
Custom `--width=` and `--height=` override the preset; aspect ratios at or
below `1.05` switch to `stack`, while wider canvases use `split`.

## 3. URL-only / small-model recipe

Editable legacy link:

`/t/link-card?url=https%3A%2F%2Fexample.com%2Fpost&siteName=Atlas+Field&heading=Quiet+interfaces&body=Fewer+controls%2C+clearer+defaults.&layout=og-horizontal&ground=tint`

For new links, emit `/t/card?kind=link&size=og-horizontal&ground=tint&...`
instead. Keep private addresses out of URL query strings.

## 4. Gotchas and verification checklist

1. **Migration mapping to `card`**:

   | `link-card` | `card` replacement |
   | --- | --- |
   | (implicit) | `kind: "link"` |
   | `layout` | `size` (`og-horizontal`, `square`, `twitter-summary`) |
   | `ground` default `tint` | pass `ground: "tint"` explicitly (`card` defaults to `surface`) |
   | `density`, `motion` | not present on `card` |

2. **No network fetch**: `hooks.js` makes zero requests to `url`. Empty
   `heading` or `body` falls back to sample defaults or blank text rather than
   scraped metadata.
3. **Optional live screenshot thumbnail**: pasting a Lolly URL Screenshot link
   into `image` requires `host.compose.renderUrl` on the host shell; without
   compose support, `link-card` prints a monogram panel using the first letter
   or digit of `siteName`, then host, then a middle dot.
4. **Two size/layout knobs**: `layout` picks canvas dimensions (`og-horizontal`
   1200x630, `square` 1080x1080, `twitter-summary` 1200x600), while
   `contentLayout` controls media placement (`auto`, `split`, `stack`, `text`).
5. **Logo fallback warning**: if `brandLogo` is `true` and the active design
   system lacks a matching light/dark mark, a status notice appears in preview.
6. Confirm host truncation reads cleanly and the replacement question (`card`
   vs legacy `link-card`) is settled before publishing.
