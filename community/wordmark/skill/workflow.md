# Wordmark workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "wordmark",
  "format": "svg",
  "inputs": {
    "text": "The Meridian",
    "style": "rule-below",
    "subheading": "Quarterly Review",
    "font": "brand",
    "weight": 600,
    "size": 140,
    "tracking": 0,
    "textCase": "as-typed",
    "align": "left",
    "padding": 16
  }
}
```

Declared formats (`1200x400` canvas, `transparentBg: true`): `svg`, `penpot`,
`emf`, `eps`, `eps-cmyk`, `dxf`, `pdf`, `pdf-cmyk`, `cmyk-tiff`, `tiff`, `png`,
`jpeg`, `webp`, `avif`. Notice `jpeg` (not `jpg`).

## 2. Via local CLI

```bash
lolly run wordmark \
  --input.text="ATELIER" \
  --style=editorial-caps \
  --subheading="Zurich & Tokyo" \
  --weight=300 \
  --size=130 \
  --tracking=18 \
  --export=svg \
  --output=wordmark.svg
```

Pass `--input.text=` on the CLI because `text` is a CLI `VALUE_FLAGS` entry
(matches `wordmark/browser-free.json`). No `wordmark` input ID is in URL-mode
`RESERVED`, and there are no `urlKey` aliases.

For print/CAD handoff, change `--export=` to `eps`, `eps-cmyk`, `pdf-cmyk`,
`dxf`, `emf`, or `cmyk-tiff`.

## 3. URL-only / small-model recipe

`wordmark` renders cleanly via resvg for supported Latin strings:

- Editable: `/t/wordmark?text=Aurora&style=clean&weight=600&size=160`
- Direct SVG: `/tool/wordmark.svg?text=LIVE&style=pill-badge&weight=700&tracking=14&size=120&padding=16`

## 4. Gotchas and verification checklist

1. **Glyph coverage and fallback**: complex characters (emoji, ZWJ sequences,
   symbols) silently switch to live `<text>` without `wmWarning`; missing font
   glyphs (`notdef > 0`) also switch to live `<text>` and populate `wmWarning`.
   In browser-free mode (`browser-free.json`), non-Latin fallback renders are
   refused because the browser picks fallback faces of its own.
2. **Style overrides**: `editorial-caps` overrides `textCase: "as-typed"` to
   uppercase and raises tracking to at least `round(size * 0.14)`. `pill-badge`
   ignores `color` and picks `#111111` or `#ffffff` for contrast on `accent`.
3. **Format name**: use `jpeg` (not `jpg`) when requesting JPEG output.
4. **OpenType features**: `features` accepts `none` (standard shaping and
   ligatures), `liga-off` (`liga=0`, `clig=0`), or `salt` (`salt=1`).
5. **Tight clean path**: `style: "clean"` with empty `subheading` and
   `padding: 0` emits the legacy single-`<path>` output with a `size * 0.12`
   margin.
6. **Length caps and scaling**: `text` is capped at 120 characters and
   `subheading` at 160 characters; the output `viewBox` grows with length and
   `size`.
7. **Token fallbacks**: unresolved `color` defaults to `#111111`, and
   unresolved `accent` falls back to `color`.
8. **Verify visually**: inspect kerning/ligatures, subtitle balance, accent
   contrast (especially `framed` and `pill-badge`), and absence of `wmWarning`
   or live `<text>` tags when delivering pure outlines.
