---
name: lolly-snippet
description: Present syntax-highlighted code or plain text inside a desktop window as a still image, animated typing/autocomplete/replace video, or offline HTML player using Snippet (snippet).
---

# Snippet (snippet)

Use `snippet` to render code or terminal text inside a desktop window chrome
(`nuremberg`, `cupertino`, `redmond`) with design-system themes, optional
comment callouts, or directed typing/selection/autocomplete motion.

Read [the snippet workflow](skill/workflow.md) for scene modes, colliding CLI
flags, custom step rules, and export limits. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Code or plain text with syntax highlighting, line numbers, or typing animation | `snippet` |
| Existing screenshot wrapped in a browser, phone, or laptop frame | `frame` |
| Existing screenshot marked up with arrows, boxes, step pins, or spotlights | `annotate` |

## Key rules

- On the CLI, **always pass `--input.fileName=`** for the window title bar
  filename (bare `--fileName=` collides case-insensitively with reserved
  `filename`); URLs use alias `name`.
- Set `scene: "still"` for clean images and comment callouts; animated scenes
  (`typing`, `demo`, `autocomplete`, `replace`, `custom`) force comments inline.
- `custom` scenes allow at most **24 steps**; `select` must match an exact
  whole-character substring, and `replace` fails motion export without a
  preceding selection.
- For long text, switch `textOverflow` from `"fit"` to `"scroll"` so text stays
  readable; `"fit"` shrinks font size to keep all lines visible.
- `windowRotate`, `windowTiltX`, and `windowTiltY` add 3D perspective, which
  may rasterize inside vector exports (SVG/PDF).
- Never put API keys, tokens, or private source code in public URL query
  strings.
