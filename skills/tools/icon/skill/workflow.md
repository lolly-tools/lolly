# Icon workflow

`icon` (`1.1.4`, `capabilities: ["compose"]`, `isolate: true`) renders
`512x512` icons (`ico`, `png`, `svg`, `penpot`, `webp`), a `1200x630` social
card (`variant: "og"`), or a complete PWA kit (`zip`).

## 1. Via MCP (`lolly_render`)

Render a single PNG favicon:

```json
{
  "toolId": "icon",
  "format": "png",
  "width": 512,
  "height": 512,
  "inputs": {
    "text": "APP",
    "background": "#0f766e",
    "color": "#ffffff",
    "shape": "rounded",
    "weight": "800",
    "tracking": -4
  }
}
```

Render the full PWA kit zip (requires `compose` on the connected surface; do
not pass a password):

```json
{
  "toolId": "icon",
  "format": "zip",
  "inputs": {
    "text": "APP",
    "appName": "Example App",
    "appShortName": "App",
    "background": "#0f766e",
    "color": "#ffffff",
    "maskable": true,
    "monochrome": true
  }
}
```

Pass an optional logo/glyph through `image` (asset reference or upload).

## 2. Via local CLI

No input id in `icon` collides with `RESERVED` CLI flags.

```bash
# Multi-size favicon (.ico) with transparent outer corners:
lolly icon --text=APP --background=#0f766e --color=#ffffff --shape=rounded --export=ico --output=./favicon.ico

# Full PWA icon kit zip + manifest.json (no --password):
lolly icon --text=APP --appName="Example App" --appShortName=App --background=#0f766e --color=#ffffff --export=zip --output=./app-icon-kit.zip

# Social card exported on its own (auto-resizes to 1200x630):
lolly icon --text=APP --appName="Example App" --appShortName=App --variant=og --background=#0f766e --color=#ffffff --export=png --output=./social-card.png
```

## 3. URL-only / small-model recipe

All non-upload inputs work in share and render links:

- Editable icon:
  `/t/icon?text=APP&background=%230f766e&color=%23ffffff&shape=rounded&appName=Example%20App&appShortName=App`
- Direct SVG icon:
  `/tool/icon.svg?text=APP&background=%230f766e&color=%23ffffff&shape=circle`
- Standalone social card PNG:
  `/tool/icon.png?variant=og&text=APP&appName=Example%20App&appShortName=App&background=%230f766e&color=%23ffffff`

Do not embed local uploaded image bytes in URLs; pass public catalog IDs or
upload in the web shell.

## 4. Gotchas and verification checklist

1. **Kit `zip` contents:** `kitPlan()` writes `favicon.ico` (`512x512`),
   `icon.svg` (`512x512`), `icon-192.png`, `icon-512.png`,
   `icon-maskable-512.png` (when `maskable: true`), `icon-monochrome-512.png`
   (when `monochrome: true`), `social-card.png` (`1200x630`, not listed in
   `manifest.json` `icons`) and `manifest.json`.
2. **Kit `zip` limits:** nested renders run sequentially inside the `10`-second
   `exportStill` budget (7 renders by default). Archives use stored method `0`
   (fixed 1980-01-01 timestamps) and reject `password`/`strongPassword`.
3. **`manifest.json` colour rule:** `background_color` and `theme_color` are
   written only when `background` is a literal hex, `rgb()` or `hsl()` colour.
   Unresolved `{color.semantic.*}` aliases are omitted from the manifest (tile
   fallback is `#0c322c`, ink fallback is `#ffffff`).
4. **Variant behaviour:** `variant: "maskable"` places the tile inside an `80%`
   square on a full-bleed square ground (`border-radius: 0`).
   `variant: "monochrome"` drops the tile ground and recolours `image` alpha via
   SVG `feColorMatrix` using `color`. `variant: "og"` swaps background/text
   colours (`color` fills the card, `background` colours the heading).
5. **Social card sizing trap:** `beforeExport` switches dimensions to
   `1200x630` only when `format !== "zip"`, `variant === "og"`, `unit` is unset
   or `px`, and requested `width`/`height` are omitted or equal. Non-square
   overrides or physical print units keep your custom size.
6. **`showGrid` is editor-only:** `showGrid: true` (default) displays `16` and
   `32` px preview chips marked `data-export-hide`. Exports omit them, and kit
   renders force `showGrid: false`.
7. **Font weight and length:** `text` accepts up to `8` characters and auto-fits
   using a fixed monospace advance (`0.62` em). Weights stop at `800` (no `900`
   Black). Keep `tracking` negative (default `-4`) to pack 3 to 4 characters.
8. **Verify before delivery:** inspect legibility at `16` px and `32` px, check
   corner transparency for `ico`/`png`/`webp`, confirm `social-card.png` is
   `1200x630`, and validate `manifest.json` inside `zip` kits.
