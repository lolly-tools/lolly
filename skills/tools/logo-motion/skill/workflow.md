# Logo in Motion workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `logo-motion` when checking arrangements,
partner fields, or export formats. The canvas defaults to `1920 x 1080` and
follows custom canvas sizes (`followsCanvasSize: true`).

```json
{
  "toolId": "logo-motion",
  "format": "mp4",
  "inputs": {
    "piece": "endcard",
    "arrangement": "fields",
    "ground": "ink",
    "heading": "Built for speed.",
    "link": "yoursite.com",
    "logoShape": "auto",
    "logoInk": "brand",
    "logoScale": 100,
    "arrive": "rise",
    "hold": 2.5,
    "leave": false
  }
}
```

For partnership lockups, pass up to `6` entries in `partners` (`{ "name": "Acme" }`
or `{ "logo": { "id": "..." }, "name": "Acme" }`). Partners without a logo file
render as fitted text.

Declared formats: `png`, `jpg`, `webp`, `svg`, `penpot`, `pdf`, `pdf-cmyk`,
`cmyk-tiff`, `pptx`, `html`, `avif`, `tiff`, `eps`, `ico`, `mp4`, `webm`,
`gif`, `apng`, `webp-anim`.

## 2. Via local CLI

No input ID collides with reserved URL or CLI flags, so pass flags directly.
Use `--export=jpg` (not `jpeg`) for JPEG output.

```bash
lolly run logo-motion \
  --piece=partner \
  --arrangement=split \
  --ground=paper \
  --heading="Stronger together" \
  --link="example.org/events" \
  --joiner=times \
  --partners='[{"name":"Northwind"},{"name":"Contoso"}]' \
  --arrive=none \
  --export=png \
  --output=partner-lockup.png
```

For square app icons, pass matching dimensions and `iconShape=full` when
uploading to app stores that apply their own corner mask:

```bash
lolly run logo-motion \
  --piece=icon \
  --iconShape=full \
  --ground=lead \
  --width=1024 \
  --height=1024 \
  --export=png \
  --output=app-icon.png
```

Motion video exports (`mp4`, `webm`, `gif`, `apng`, `webp-anim`) require the
browser tier to drive `clock.__lollyFrameRender`.

## 3. URL-only / small-model recipe

Editable end-card link (keep partner logo assets and long JSON lists in MCP or
CLI):

`/t/logo-motion?piece=endcard&arrangement=centre&ground=ink&heading=See+you+next+time&link=example.org&arrive=fade&hold=2&leave=false`

Keep unreleased partnership announcements or private logos out of public links.

## 4. Gotchas and verification checklist

1. **`build` and `pop` SVG rules:** Piece-by-piece animation parses only flat
   SVG logos (`<= 200 KB`, `2` to `28` grouped pieces, `<= 400` outlines) with
   no `transform`, `mask`, `filter`, `clip-path`, `stroke`, non-empty `<defs>`,
   or live `<text>`. Complex or raster marks trigger an `inputNotice` on
   `arrive` and animate as one unit.
2. **Exit motion and SVG exports:** `leave: true` animates parts out after
   `hold` in video/animated exports via the Web Animations API, while `svg`
   exports retain only the arrival metadata and keep the finished frame.
3. **Still exports show the finished pose:** `clock.__lollyFrameRender` marks
   `stillPose = true`, so `png`, `jpg`, `pdf`, and other stills always capture
   the completed composition instead of an empty opening frame.
4. **Export duration vs `hold`:** `tool.json` defaults video length to `5` s,
   while `hooks.js` computes the full clip length as `data-clip-ms` (arrival +
   `hold` + optional exit). Increase `--seconds=` when using long `hold`
   values (slider `0.5..8` s, hook clamp `0.5..12` s) or `leave: true`.
5. **Custom logo and missing-mark behavior:** Uploading `logo` bypasses
   automatic reverse/mono selection across grounds. When leaving `logo` empty
   on a design system without a matching mark for that ground, `lgEmpty` displays
   a fallback prompt and logs a warning.
6. **Verify before delivery:** Confirm format spelling (`jpg`, not `jpeg`),
   check `inputNotices` for piece-by-piece fallback messages, verify partner
   text sizing and contrast on `picture` washes, and confirm `iconShape: "full"`
   for store icons.
