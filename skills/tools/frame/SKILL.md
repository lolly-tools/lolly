---
name: lolly-frame
description: Frame a screenshot or image inside a browser, phone, laptop, or bare window on a gradient, solid, or transparent backdrop using Frame (frame).
---

# Frame (frame)

Use `frame` to present a screenshot or graphic with window/device chrome,
padding, rounded corners, drop shadow, and a design-system backdrop.

Read [the frame workflow](skill/workflow.md) for framing controls, remote vs
uploaded image caveats, transparency rules, and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Present a clean screenshot in a browser, phone, laptop, or bare shadow frame | `frame` |
| Mark up a screenshot with arrows, boxes, step pins, callouts, highlights, or spotlight dims | `annotate` |
| Render code or plain text with syntax highlighting or typing animation | `snippet` |

## Key rules

- Supply `image` with an uploaded file, asset ID, or remote Lolly tool URL;
  without one, `frame` renders a placeholder screen.
- Plain share URLs cannot carry local uploaded screenshot bytes.
- Use `imageFraming` (`zoom`, `x`, `y`, `rotate`, `pitch`, `yaw`) to fit
  non-16:10 screenshots inside browser, laptop, or bare frames.
- `windowStyle` (`nuremberg`, `cupertino`, `redmond`) and `url` apply only when
  `frame: "browser"`; protocol prefixes and trailing slashes are stripped from
  the address pill.
- `backdrop: "transparent"` clears the export background only for
  alpha-capable formats (`png`, `webp`, `avif`, `svg`).
- `frame` exports stills only (`1600x1000`); use `snippet` for animated demos.
