# URL Screenshot workflow

## 1. Via MCP (`lolly_render`)

Public web page capture (`png`, `jpg`, `pdf`, or `svg`):

```json
{
  "toolId": "url-shot",
  "format": "png",
  "inputs": {
    "url": "https://example.com",
    "scrollDepth": 0,
    "zoom": 1,
    "waitMs": 800,
    "css": ".cookie-banner { display: none !important; }",
    "recolor": "none"
  }
}
```

Desktop-and-phone compare (`side` or `overlap`) and scroll-pan video
(`webm`/`mp4` using `scrollDepth` to `scrollTo`, default duration `4` s) run
through the `beforeExport` web/desktop capture path rather than the direct
terminal `captureUrl` path.

Declared manifest formats (`1280x720` default): `png`, `jpg`, `webp`, `svg`,
`penpot`, `pdf`, `webm`, `mp4`, `avif`, `tiff`, `gif`.

## 2. Via local CLI

No input id collides with reserved CLI flags, and no `urlKey` aliases exist.
Install the scoped Chromium browser once with `lolly install-browser`:

```bash
lolly run url-shot \
  --url=https://example.com \
  --width=1280 \
  --height=720 \
  --scrollDepth=0 \
  --waitMs=1000 \
  --recolor=none \
  --cropTop=0.1 \
  --export=png \
  --output=shot.png
```

On the local CLI/TUI, `url-shot` supports **`png`, `jpg`, `pdf`, and `svg`**
only. Asking for `webp` prints `"WebP capture needs the desktop app - in the
terminal use png, jpg, pdf, or svg."`, and `webm`, `mp4`, `penpot`, `avif`,
`tiff`, and `gif` are rejected.

## 3. URL-only / small-model recipe

`/t/url-shot?url=https%3A%2F%2Fexample.com&width=1280&height=720&waitMs=800&zoom=1&format=svg`

Pass `width`/`height` for viewport size, `dpi` for pixel density (`dpr = dpi /
96` when `> 96`), and exact manifest ids for all tool options. The in-app
**Compose visually** button opens only for same-origin targets (`/...` paths
or matching `location.origin`).

## 4. Gotchas and verification checklist

1. **Public-only egress on MCP**: hosted MCP enables `capturePublicOnly`,
   refusing `file:`/`data:`/non-http(s) URLs, userinfo credentials,
   `localhost`/`.local`/`.internal`, and private/loopback/link-local/CGNAT/
   multicast IP literals. Local CLI/TUI allows capturing your own `localhost`.
2. **CLI feature split**: `captureParamsFrom` ignores `compare`,
   `mobileWidth`, `mobileHeight`, and `scrollTo`. Use the desktop app or
   browser extension for `side`/`overlap` comparisons, `webp`, or `webm`/`mp4`
   scroll pans.
3. **True vector SVG and PDF nuances**: `pdf` uses Chromium `page.pdf()`
   (selectable text, ignores `crop*` insets). `svg` walks DOM geometry with
   outlined fonts and zooms by shrinking viewport + raising DPR; if the walk
   fails or differs too much from a raster check, it falls back to a PNG
   embedded inside `<svg><image>` and records a note.
4. **Custom CSS safety filter**: `hooks.js` decodes CSS escapes and blocks
   `@import`, `url(...)`, `src(...)`, `image(...)`, and `image-set(...)` except
   `data:` or `#` references. On CLI, CSS injects as a DevTools inspector
   stylesheet so strict page CSP `style-src` headers do not block overrides.
5. **Crop bounds and recolor**: `cropTop`/`cropRight`/`cropBottom`/`cropLeft`
   accept `0`-`0.9` fractions; keep `cropTop + cropBottom < 1` and
   `cropLeft + cropRight < 1`. In `recolor: "hue"`, `hue` rotates `0`-`360`
   degrees. In `recolor: "tint"`, CLI renders a top-layer multiply overlay in
   `tintColor` above the grayscale filter.
6. **Timeouts and settle**: Chromium navigation times out after `45 s`.
   `waitMs` accepts `0`-`15000` ms (`500` ms default). `scrollDepth` `0`-`1`
   pans proportionally; re-scrolls after `waitMs` so late-loaded SPAs settle.
7. **No caching, explicit capture**: captures never run during `onInit`,
   `onInput`, or thumbnail generation, and nothing is cached across runs.
8. **Verify visually**: inspect the output for cookie banners, lazy-loaded
   blank images, font fallback, unintended clipping from `crop*`, and any
   SVG raster-fallback note on stderr or warnings.
