---
name: lolly-jump
description: Build a serverless one-link landing page or press-and-hold forwarder whose entire state travels inside the share link using Jump (jump).
---

# Jump (jump)

Use `jump` to publish a bio/link landing page or redirect forwarder with zero
server storage: the links, heading, colours, and style ride inside the share
URL (`z` packed or `zx` password-gated).

Read [the jump workflow](skill/workflow.md) for the `render.export: false`
limit, URL aliases, link cap, redirect rules, and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Live clickable link page or forwarder carried inside one URL | `jump` |
| Static social link preview graphic (PNG/SVG/PDF) | `card` (`kind: "link"`) |
| Screenshot or PDF capture of an existing live URL | `url-shot` |
| Scannable QR image pointing to a Jump link | `qr-code` |

Legacy `link-card` is deprecated; prefer `card` with `kind: "link"` for new
static link preview tiles.

## Key rules

- `jump` declares only `formats: ["html"]` and sets `export: false` and
  `webPreview: true`. There is no Download button for PNG, SVG, or PDF; share
  the link with `nostage` for a plain chrome-free web page.
- `links` (alias `l`) holds up to **10 valid rows** in `[URL, Name, Emoji]`
  column order; extra rows trigger a warning notice and are ignored.
- Bare domains receive `https://`; anchor links permit `http:`, `https:`,
  `mailto:`, `tel:`, and `sms:`. Auto-redirects (`onVisit: "forward"` or
  `"gate"`) permit only `http:`, `https:`, `mailto:`, and `tel:`.
- `color`, `background`, and `accent` automatically generate both light and
  dark `prefers-color-scheme` palettes on every page.
- `footer` (alias `ft`, default `true`) prints "Made with Lolly" only on the 5
  animated styles (`cinema`, `aurora`, `editorial`, `mural`, `orbit`), never
  on `buttons`, `cards`, or `minimal`.
- Never place private credentials or sensitive URLs in unencrypted share links;
  use Share password packing (`zx`) to protect a forwarder.
