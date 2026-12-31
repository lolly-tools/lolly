# Sandbox workflow

## 1. Via MCP (`lolly_render`)

Requires a browser-tier renderer (`LOLLY_WEB_BASE` / Tier-B web shell) so the
iframe runs and snapshots into `.rwc-shot`:

```json
{
  "toolId": "sandbox",
  "format": "png",
  "inputs": {
    "mode": "tsx",
    "html": "<div id=\"root\"></div>",
    "css": "body { margin: 0; padding: 32px; font-family: sans-serif; }",
    "js": "export default function App() { const [n, setN] = React.useState(3); return <h1>Count: {n}</h1>; }",
    "head": ""
  }
}
```

Declared formats (`1280x800` default): `png`, `svg`, `penpot`, `pdf`, `jpg`,
`webp`.

## 2. Via local CLI

No input id collides with reserved CLI flags, and no `urlKey` aliases exist.
Pure DOM-less Node export skips `beforeExport` when `document` is absent, so
use a browser-tier export environment or generate a shareable link with
`--share`:

```bash
lolly run sandbox \
  --mode=none \
  --html="<h1>Hello</h1><p>Rendered offline.</p>" \
  --css="body{padding:40px;background:#101418;color:#eef2f6}" \
  --export=png \
  --output=sandbox.png
```

Use `--share` to open the live interactive editor (append `&full` to open the
chrome-free full-page preview directly).

## 3. URL-only / small-model recipe

`/t/sandbox?mode=none&html=%3Ch1%3EHi%3C%2Fh1%3E&css=body%7Bpadding%3A24px%7D&full`

Pass `html`, `css`, `js`, `head`, and `mode` (`none`, `jsx`, `ts`, `tsx`).
Keep snippets short in URLs; live browser URL sync drops any scalar value over
`150` characters. In the web app, **Copy for slide** builds a
`/#/tool/sandbox?...` URL for pasting onto a Design slide.

## 4. Gotchas and verification checklist

1. **Iframe isolation & opaque origin**: the preview iframe omits
   `allow-same-origin` so user code cannot access the host origin, cookies, or
   storage. A lightweight in-memory `localStorage` shim prevents errors when
   code reads `window.localStorage`.
2. **Offline execution & import stripping**: React, ReactDOM, and Babel
   Standalone are vendored locally under `/tools/sandbox/lib/` and run with
   Babel's **classic** JSX runtime. `adaptPastedModules()` maps `react` named
   imports to `React.<Name>`, rewrites `export default` to `App`, and **strips
   all other `import` statements** (`react-dom`, third-party packages). Export
   `App` or `Main` to auto-mount into `#root` (auto-added for non-full-doc
   HTML).
3. **External resources blocked offline**: remote stylesheets, scripts,
   `@import`, CSS `url(https://...)`, and media stay blocked by default. Framed
   (`?iframe`) and off-screen renders keep externals permanently blocked with
   no prompt banner and do not read or write local IndexedDB drafts.
4. **Browser-tier export mirror**: `beforeExport` temporarily resizes the
   iframe to the requested export width/height and posts a DOM snapshot
   (`canvas` flattened via `toDataURL('image/png')`; WebGL gets
   `preserveDrawingBuffer: true`) back to `.rwc-shot`. `cleanShot()` strips
   `<script>`, `<iframe>`, `<object>`, `<embed>`, `<link>`, `<meta>`,
   `<base>`, `<noscript>`, `<template>`, event handlers, `javascript:`/`vbscript:`/
   `data:text/html` URLs, SVG `href` animations, and custom elements (converted
   to `<span>`). DOM-less Node export cannot run this path.
5. **Default white light backdrop**: fragment HTML gets a reset pinning
   `color-scheme: light` and `background: #fff`; declare your own `body` rules
   or pass a full `<!doctype html>` document to override.
6. **Precedence on load**: URL/model content beats the local IndexedDB draft
   (`rwc-store`), which beats the built-in starter snippet. Because
   `singleInstance: true` and `sidebar: false`, panes render on the canvas.
7. **Timeout safety**: `beforeExport` waits up to `1.6 s` inside the hook
   budget before falling back to the last preview snapshot; keep heavy startup
   scripts fast for reliable exports.
8. **Verify visually**: inspect exported output for missing custom elements,
   stripped external fonts/CDNs, blank WebGL canvases, or cropped layouts at the
   target width and height.
