# Card workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "card",
  "format": "png",
  "inputs": {
    "kind": "link",
    "size": "og-horizontal",
    "style": "editorial",
    "ground": "tint",
    "url": "https://example.com/notes/quiet-interfaces",
    "siteName": "Studio Notes",
    "heading": "Quiet interfaces do more with less",
    "body": "Fewer controls, clearer defaults, and steady layouts across sizes.",
    "brandLogo": true
  }
}
```

Supported formats: `png`, `jpg`, `webp`, `svg`, `penpot`, `pdf`, `avif`,
`tiff`, `mp4`, `webm`, `gif`, `html`. Note that JPEG export uses `jpg` (not
`jpeg`). `card` declares no `motion` input even though video formats appear in
the manifest.

### Field visibility by `kind`

| `kind` | Extra fields shown (besides `heading`) |
| --- | --- |
| `message` | `eyebrow`, `subheading`, `body`, `image` |
| `release` | `version`, `eyebrow`, `subheading`, `body`, `cta`, `image` |
| `speaker` | `subheading`, `sourceAuthor`, `jobTitle`, `image` |
| `quote` | `body`, `sourceAuthor`, `jobTitle`, `image` |
| `link` | `url`, `siteName`, `body`, `image` |
| `title-card` | `eyebrow`, `subheading`, `image` |
| `lower-third` | `subheading`, `sourceAuthor`, `jobTitle` |
| `chapter` | `chapterNumber`, `eyebrow`, `subheading` |
| `end-card` | `eyebrow`, `subheading`, `body`, `cta`, `url`, `image` |

`image` accepts an asset or a Lolly URL Screenshot link; `imageFit` (`cover` or
`contain`) and `imageFraming` (`zoom`, `x`, `y`) adjust the crop.

## 2. Via local CLI

```bash
lolly run card \
  --kind=release \
  --size=og-horizontal \
  --style=editorial \
  --ground=surface \
  --version=v3.2 \
  --eyebrow="Quarterly Release" \
  --heading="Built for print and screen" \
  --body="Balanced hairlines and predictable scale across formats." \
  --cta="Read the notes" \
  --export=png \
  --output=release-card.png
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
Passing custom `--width=` and `--height=` overrides preset dimensions (unless
the canvas is literally 1200x630 with a non-default `size`).

## 3. URL-only / small-model recipe

Editable link:

`/t/card?kind=link&size=og-horizontal&style=classic&ground=tint&url=https%3A%2F%2Fexample.com%2Fpost&siteName=Studio+Notes&heading=Clear+cards+for+every+channel&body=One+design+system+across+every+size.`

`card` declares no short `urlKey` aliases; use full input IDs. Keep private
copy out of URL query strings.

## 4. Gotchas and verification checklist

1. **Refused exports on overflow**: `card` calculates wrapped line heights down
   to a minimum type floor (18 px heading and 14 px body on most kinds; 20 px
   heading on `title-card`; 16 px heading on `lower-third`; 15 px body on
   `quote` and 15 px `sourceAuthor` on `speaker`). If copy still overflows,
   the preview prints a refusal alert and `beforeExport` throws to stop the
   export. Shorten the copy or step up to a larger `size`.
2. **Host-only URLs**: `url` strips scheme, credentials, path, query, fragment,
   trailing dot and leading `www.`, printing only the host name.
3. **No automatic metadata fetch**: `url` never downloads titles, descriptions
   or images. Always pass text inputs explicitly.
4. **Shape classes**: `contentLayout: "auto"` chooses layout from width/height
   ratio (`tall` under 0.85, `square` 0.85 to 1.2, `wide` 1.2 to 2.2, `banner`
   2.2 and above).
5. **Contrast and logo polarity**: `ground` defaults to `surface` (different
   from `link-card`, which defaults to `tint`). `style: "contrast"` checks the
   logo polarity against the accent surface rather than the paper surface.
6. Confirm no `size` error notice or missing-logo warning appears, and inspect
   `image` framing on `split`, `stack` and `strip` layouts.
