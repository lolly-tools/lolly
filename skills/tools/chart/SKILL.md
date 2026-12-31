---
name: lolly-chart
description: Turn CSV or TSV tables into on-brand vector charts, statistical plots, 3D scenes and animated data stories using Chart (chart).
---

# Chart (chart)

Use `chart` instead of hand-coding SVG bars, axes, legends, or chart paths.
Paste CSV or TSV directly into `data` (first row = column headers) and choose
an honest visual encoding from the declared families.

Read [the chart workflow](skill/workflow.md) for renderer modes, `urlKey`
aliases, colliding CLI flags and verification checks. Read
[the actual input definitions](reference/inputs.json) for all choices.

## Choose a renderer (`renderMode` / alias `rm`)

| Mode | Best for |
| --- | --- |
| `vector` | Publication-grade 2D SVG/PDF/PNG charts (bars, lines, dots, donuts, bullets) |
| `statistical` | Distributions, intervals, candlesticks, difference areas |
| `scene` | Extruded 3D bar/bubble/terrain scenes |
| `cinematic` | Animated tours and reveal flights (`mp4`, `webm`, `gif`) |

## Key rules

- Always set `data` (alias `d`) as clean CSV/TSV with a header row.
- Set `heading` (alias `t`) and `subheading` (alias `st`) so every chart is
  self-explanatory with units.
- On the CLI, prefix colliding flags: `--input.width=` and `--input.height=`
  (bare `--width=` / `--height=` control the export canvas).
- Use `chartIntent` (alias `goal`: `compare`, `trend`, `composition`,
  `distribution`, or `auto`) when unsure which chart form defends the data.
- Keep `yZero: true` for bar charts so lengths encode magnitudes honestly.
