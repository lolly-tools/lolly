---
name: lolly-link-card
description: "Operate the Lolly Link Card tool (link-card) using its declared inputs and supported output formats."
---

# Link Card

Tool ID: `link-card`. Tool version: `1.3.0`. Engine range: `^1.358.0`.

Paste a link, get a social card in your design system - title, description, site chip and a thumbnail, at Open Graph, square or summary size.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, svg, penpot, pdf, avif, tiff, mp4, webm, gif, html, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| brandLogo | boolean |  |
| logoSize | select |  |
| url | url |  |
| heading | text |  |
| body | longtext |  |
| siteName | text |  |
| image | asset |  |
| imageFit | select |  |
| imageFraming | vector |  |
| layout | select |  |
| style | select |  |
| color | color |  |
| background | color |  |
| accent | color |  |
| ground | select |  |
| density | select |  |
| contentLayout | select |  |
| ornament | select |  |
| motion | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
