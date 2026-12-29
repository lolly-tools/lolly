---
name: lolly-signature
description: "Operate the Lolly Signature tool (signature) using its declared inputs and supported output formats."
---

# Signature

Tool ID: `signature`. Tool version: `1.1.0`. Engine range: `^1.0.0`.

Sign with a finger, stylus or mouse and get a clean signature on transparency - SVG or PNG, with nib styles and optional endorsement lockups.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: svg, penpot, png, webp, avif, pdf, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| strokes | longtext | d |
| penStyle | select | ps |
| inkTone | select | it |
| color | color | c |
| penWidth | number | pw |
| smoothing | number | sm |
| presentation | select | pr |
| signerName | text | sn |
| signerTitle | text | st |
| signedDate | date | sd |
| trim | boolean | tr |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
