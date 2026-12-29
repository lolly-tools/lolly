---
name: lolly-org-chart
description: "Operate the Lolly Flow Chart tool (org-chart) using its declared inputs and supported output formats."
---

# Flow Chart

Tool ID: `org-chart`. Tool version: `1.2.2`. Engine range: `^1.12.0`.

Build flow charts on an open canvas - drag cards, connect them, and the lines route and stick to the boxes.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, svg, penpot, pdf, jpg, webp, avif, tiff, emf, pdf-cmyk, pptx, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| background | color |  |
| boxes | blocks | bx |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
