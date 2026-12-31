# Frame workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "frame",
  "format": "png",
  "inputs": {
    "image": {
      "source": "remote",
      "id": "https://lolly.tools/tool/gradient.svg?count=3&color1=%230ea5e9&color2=%23a78bfa&color3=%230b1021",
      "_unresolved": true
    },
    "frame": "browser",
    "windowStyle": "nuremberg",
    "url": "https://example.org/docs",
    "title": "Documentation",
    "backdrop": "gradient",
    "background": "{color.semantic.primary}",
    "color2": "{color.semantic.secondary}",
    "padding": 72,
    "scale": 78,
    "radius": 16,
    "shadow": 55,
    "dark": false
  }
}
```

Declared formats (`1600x1000` canvas): `png`, `jpg`, `webp`, `svg`, `penpot`,
`pdf`, `avif`, `tiff`.

## 2. Via local CLI

```bash
lolly run frame \
  --image=./screenshot.png \
  --frame=browser \
  --windowStyle=cupertino \
  --url=https://example.org \
  --title="Product overview" \
  --backdrop=solid \
  --background=#0f172a \
  --dark=true \
  --export=png \
  --output=framed.png
```

No input ID on `frame` collides with reserved CLI flags, and `frame` defines no
`urlKey` aliases.

## 3. URL-only / small-model recipe

Plain links cannot embed local image bytes, so use a URL-only link either to
set frame chrome for a user to drop a screenshot onto, or with a public remote
Lolly tool asset:

`/t/frame?frame=laptop&backdrop=gradient&title=Release+notes&padding=80&scale=80`

For `frame: "none"` with a transparent cutout:

`/t/frame?frame=none&backdrop=transparent&padding=48&scale=88&radius=24&shadow=40`

Never point `background` or `color2` at `url(...)` values; the hook strips
them to block external fetches from shared links.

## 4. Gotchas and verification checklist

1. **Missing image**: omitting `image` renders a generic placeholder wireframe
   rather than failing. Confirm the intended screenshot is present before
   delivering.
2. **Upload caveat**: local uploads stay on the user's device and are lost in
   plain share links. Send an exported image, a `.lolly` session, or a link
   configured for the recipient to drop in their own screenshot.
3. **Aspect ratio and cropping**: browser, laptop, and bare frames use a
   `16:10` screenshot viewport; phone frames size stage width to `scale * 0.22%`
   of the canvas. Adjust `imageFraming` (`zoom` `100`-`400`, `x`/`y` `0`-`100`,
   `rotate` `-180`-`180`, `pitch`/`yaw` `-45`-`45`) so key UI stays unclipped.
4. **Browser-only inputs**: `windowStyle` (`nuremberg`, `cupertino`, `redmond`)
   and `url` apply only when `frame: "browser"`. `title` appears on browser
   tabs and phone status bars.
5. **Transparency**: `backdrop: "transparent"` clears the export canvas only
   for `png`, `webp`, `avif`, and `svg`. Use `solid` or `gradient` for `jpg`,
   `pdf`, or `tiff`.
6. **Color fallbacks**: unresolved semantic color tokens fall back to neutral
   lights (`#dfe6f0` and `#f4f1ec`).
7. **Verify visually**: inspect dark vs light window chrome contrast (`dark`),
   shadow clipping near canvas edges at high `scale` with low `padding`, and
   stripped host text in the address bar.
