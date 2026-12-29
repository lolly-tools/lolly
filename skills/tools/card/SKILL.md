---
name: lolly-card
description: "Operate the Lolly Card tool (card) using its declared inputs and supported output formats."
---

# Card

Tool ID: `card`. Tool version: `1.1.0`. Engine range: `^1.293.0`.

One card tool for social tiles, editorial highlights, links and video titles in your design system, responsive across portrait, square, wide and banner sizes.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, svg, penpot, pdf, avif, tiff, mp4, webm, gif, html, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| kind | select |  |
| size | select |  |
| brandLogo | boolean |  |
| logoSize | select |  |
| eyebrow | text |  |
| version | text |  |
| chapterNumber | text |  |
| url | url |  |
| siteName | text |  |
| heading | text |  |
| subheading | text |  |
| body | longtext |  |
| sourceAuthor | text |  |
| jobTitle | text |  |
| cta | text |  |
| image | asset |  |
| imageFit | select |  |
| imageFraming | vector |  |
| style | select |  |
| color | color |  |
| background | color |  |
| accent | color |  |
| ground | select |  |
| contentLayout | select |  |
| ornament | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
