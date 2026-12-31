---
name: lolly-wayfinding-signage
description: Create print- and screen-ready directional, room, aisle, notice, hours, price, promo and safety signs using Wayfinding Signage (wayfinding-signage).
---

# Wayfinding Signage (wayfinding-signage)

Use `wayfinding-signage` for readable, distance-checked signage across events,
offices, retail and facilities. Export print-ready PDF/CMYK PDF/SVG/DXF or
screen PNG/WebP/MP4.

Read [the signage workflow](skill/workflow.md) for sign kinds, reading-distance
sizing, MCP/CLI/URL examples and checks. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Pick `kind`: `direction`, `room`, `aisle`, `notice`, `hours`, `price`,
  `promo`, `funded-project`, or `safety`.
- Set `distance` (`desk`, `room`, `hall`, or `custom` + `distanceMetres`) so
  minimum legible text height is enforced for the viewing distance.
- Pick `size` (`a4`, `a3`, `a2`, `a1`, landscape variants, etc.) and `signLook`
  + `ground` (`tint`, `lead`, `ink`, `surface`).
- Read `lolly://assets` before supplying `eventLogo` or `safetySymbol`.
- For safety signs, choose the exact `safetyClass` (`warning`, `mandatory`,
  `prohibition`, `safe-condition`, `fire`) and keep the message plain and short.
