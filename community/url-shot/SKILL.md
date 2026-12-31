---
name: lolly-url-shot
description: Capture a live web page as a raster image, true vector SVG/PDF, scroll-pan video, or desktop-and-phone comparison using URL Screenshot (url-shot).
---

# URL Screenshot (url-shot)

Use `url-shot` to capture a real rendered web page at a chosen scroll depth,
zoom, crop, recolor, and custom CSS override. Requires `capabilities:
["capture"]` and a real browser engine.

Read [the url-shot workflow](skill/workflow.md) for capture/network limits,
CLI vs desktop format differences, CSS restrictions, and verification checks.
Read [the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Screenshot, vector print, or scroll-pan video of a live URL | `url-shot` |
| Static social link preview tile (never fetches the URL) | `card` (`kind: "link"`) |
| Clickable one-link landing page or forwarder | `jump` |
| Wrap an existing screenshot in a browser, phone, or laptop frame | `frame` |
| Mark up an existing screenshot with arrows, boxes, or callouts | `annotate` |

Legacy `link-card` is deprecated; prefer `card` with `kind: "link"`.

## Key rules

- **Browser/capture requirement**: the plain browser web app cannot capture
  external URLs on its own. Use the desktop app, the browser extension, or the
  CLI/TUI with scoped Chromium (`lolly install-browser`).
- Always pass `url` explicitly; the default points to `https://lolly.tools`.
- **Hosted MCP (`capturePublicOnly`)** blocks non-`http(s)` schemes, embedded
  credentials, `localhost`, `.local`, `.internal`, and private/loopback/
  link-local/CGNAT/multicast IP literals. Local CLI permits `localhost`.
- **CLI (`captureUrl`) supports only `png`, `jpg`, `pdf`, and `svg`.** `webp`,
  `webm`, `mp4`, `penpot`, `avif`, `tiff`, `gif`, viewport `compare`
  (`side`/`overlap`), and `scrollTo` video pans require the desktop/extension
  `beforeExport` path.
- Custom `css` cannot load external resources (`@import`, `url(...)`, `src(...)`,
  `image(...)`, `image-set(...)` are refused unless `url()` uses `data:` or
  `#`).
- Capture runs only at explicit preview/export time (`beforeExport`), never on
  input edits or thumbnail generation, with no caching between runs.
