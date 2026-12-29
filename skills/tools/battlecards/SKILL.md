---
name: lolly-battlecards
description: "Operate the Lolly Battlecards tool (battlecards) using its declared inputs and supported output formats."
---

# Battlecards

Tool ID: `battlecards`. Tool version: `1.7.0`. Engine range: `^1.358.0`.

Turn any table into battlecards, tickets, coupons or tiles - one card per row or n-up on a print sheet with trim and crop marks.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, svg, penpot, pdf-cmyk, emf, png, webp, avif, jpeg, tiff, cmyk-tiff, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| kind | select |  |
| title | text |  |
| data | table | t |
| footer | text |  |
| cardSize | select |  |
| sheetSize | select |  |
| gutterMm | number |  |
| cropMarks | boolean |  |
| style | select |  |
| ground | select |  |
| accent | color |  |
| bg | color |  |
| ink | color |  |
| orientation | select |  |
| layout | select |  |
| density | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
