# Jump workflow

## 1. Via MCP (`lolly_render`)

`jump` is a live web-page tool (`render.export: false`, `webPreview: true`,
`formats: ["html"]`). When generating standalone HTML markup:

```json
{
  "toolId": "jump",
  "format": "html",
  "inputs": {
    "heading": "Northwind Studio",
    "subheading": "Everything we make, one link.",
    "style": "aurora",
    "mood": "calm",
    "accent": "#2563eb",
    "background": "#0b1020",
    "color": "#eef2ff",
    "footer": true,
    "onVisit": "page",
    "links": {
      "columns": ["URL", "Name", "Emoji"],
      "rows": [
        ["https://example.com/work", "Portfolio", ""],
        ["https://example.com/book", "Book a session", ""],
        ["https://example.com/hello", "Contact", ""]
      ]
    }
  }
}
```

Declared format (`900x1400` preview frame): `html` only. No `png`, `jpg`,
`svg`, or `pdf` format is declared; to render a static picture of a published
Jump page, pass the Jump URL to `url-shot` or create a graphic with `card`
(`kind: "link"`).

## 2. Via local CLI

No input id or `urlKey` collides with reserved CLI flags. Prefer `--share` to
emit a shareable web-page URL, or `--export=html` for the hydrated HTML
document:

```bash
lolly run jump \
  --heading="Talk links" \
  --subheading="Slides, paper, and demo." \
  --style=cards \
  --links='{"columns":["URL","Name","Emoji"],"rows":[["https://example.com/slides","Slides",""],["https://example.com/demo","Demo",""]]}' \
  --share
```

To publish the interactive page without editor chrome, append `&nostage` to
the generated URL (the Share dialog ticks "Open as a web page (no controls)"
by default for `webPreview` tools).

## 3. URL-only / small-model recipe

`jump` provides compact `urlKey` aliases for every input:

| Input | Alias | Input | Alias |
| --- | --- | --- | --- |
| `style` | `st` | `links` | `l` |
| `mood` | `m` | `heading` | `t` |
| `color` | `ink` | `subheading` | `sub` |
| `background` | `pp` | `avatar` | `av` |
| `accent` | `ac` | `backdrop` | `bg` |
| `footer` | `ft` | `onVisit` | `go` |

Minimal URL example:

`/t/jump?st=cards&t=Find+us&sub=Links&l=%7B%22columns%22%3A%5B%22URL%22%2C%22Name%22%2C%22Emoji%22%5D%2C%22rows%22%3A%5B%5B%22https%3A%2F%2Fexample.com%22%2C%22Site%22%2C%22%22%5D%5D%7D&nostage`

## 4. Gotchas and verification checklist

1. **No file export in web UI**: `render.export: false` hides the Download
   control. HTML export returns the template fragment/markup, while the live
   experience runs inside the browser via the share link (`z` packed or `zx`
   password-locked).
2. **10-link ceiling**: only the first `10` valid rows render; `8`-`10` rows
   emit an info notice and `> 10` rows emit a warning notice. Empty URL rows
   are skipped silently.
3. **Schemes and redirects**: anchor links allow `http:`, `https:`, `mailto:`,
   `tel:`, and `sms:`. Bare hosts (`example.com`, `localhost:8080`) get
   `https://`. `onVisit: "forward"` and `"gate"` (`900 ms` press-and-hold)
   redirect only on visitor pages (not inside the editor) and only allow
   `http:`, `https:`, `mailto:`, and `tel:` (not `sms:`). Unsafe schemes fall
   back to the link list.
4. **Emoji and ghost glyphs**: emoji cells are trimmed to `4` graphemes (ZWJ
   safe). Blank emoji cells fall back to the first uppercased grapheme of the
   label as the giant ghost mark in `cinema`. Blank Name cells show the bare
   host (`www.` removed; `mailto:` keeps the email address).
5. **Dual colour schemes**: hooks always derive both light and dark token sets
   from `color`, `background`, and `accent` (accepts `#rgb` or `#rrggbb`).
   Visitors see whichever mode matches `prefers-color-scheme`.
6. **Styles and motion**: `aurora` uses a WebGL1 glass-refraction shader with
   blurred CSS lobes as fallback. `mural` adds proximity scroll snapping on
   visitor pages. `mood` (`calm`, `bold`, `electric`) scales motion only on
   animated styles; `prefers-reduced-motion: reduce` keeps pages still.
7. **Uploads in links**: `avatar` and `backdrop` catalog references keep URLs
   short; uploaded images open only on the uploading device unless the share
   link is packed.
8. **Verify before sharing**: check that `links` contains 1-10 valid URLs,
   verify both light and dark contrast, confirm `nostage` is appended when
   distributing a standalone link page, and test `onVisit: "gate"` or
   `"forward"` in a visitor view.
