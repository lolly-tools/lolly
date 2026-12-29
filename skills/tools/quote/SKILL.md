---
name: lolly-quote
description: "Operate the Lolly Sales Quote tool (quote) using its declared inputs and supported output formats."
---

# Sales Quote

Tool ID: `quote`. Tool version: `1.3.0`. Engine range: `^1.358.0`.

A sales quote from a table of line items: each line's total, the subtotal, a discount, tax and the amount due, worked out as you type.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, png, svg, jpeg, webp, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| lines | table | t |
| heading | text |  |
| customer | text |  |
| number | text |  |
| date | date |  |
| validUntil | date |  |
| currency | select |  |
| discount | number |  |
| tax | number |  |
| taxLabel | text |  |
| highlight | number |  |
| notes | longtext |  |
| style | select |  |
| orientation | select |  |
| accent | color |  |
| background | color |  |
| ink | color |  |
| ground | select |  |
| density | select |  |
| layout | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
