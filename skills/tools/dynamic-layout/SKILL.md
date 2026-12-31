---
name: lolly-dynamic-layout
description: "Operate the Lolly Dynamic Layout tool (dynamic-layout) using its declared inputs and supported output formats."
---

# Dynamic Layout

Tool ID: `dynamic-layout`. Tool version: `2.0.0`. Engine range: `^1.293.0`.

One message in eight arrangements, from poster to magazine page, worked out again for every size and coloured by the active design system, with motion.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, svg, penpot, pdf, pdf-cmyk, cmyk-tiff, pptx, html, avif, tiff, emf, mp4, webm, gif, apng, webp-anim, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| arrangement | select |  |
| theme | select | ground |
| heading | text |  |
| subheading | text |  |
| body | longtext |  |
| detail | text |  |
| cta | text |  |
| bgImage | asset |  |
| imageFit | select |  |
| imageFraming | vector |  |
| imageFilter | select |  |
| bgOpacity | number |  |
| headshot | asset |  |
| headshotFraming | vector |  |
| motion | select |  |
| logo | select |  |
| logoStyle | select |  |
| headingFontSize | number |  |
| headingFontWeight | number |  |
| subheadingFontSize | number |  |
| subheadingFontWeight | number |  |
| bodyFontSize | number |  |
| bodyFontWeight | number |  |
| ctaFontSize | number |  |
| ctaFontWeight | number |  |
| ctaTypography | select |  |
| fgColor | color |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
