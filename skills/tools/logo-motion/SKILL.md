---
name: lolly-logo-motion
description: "Operate the Lolly Logo in Motion tool (logo-motion) using its declared inputs and supported output formats."
---

# Logo in Motion

Tool ID: `logo-motion`. Tool version: `1.0.0`. Engine range: `^1.293.0`.

The design system's logo as an opening, an end card, a partnership or an app icon, still or moving. The artwork itself is never changed.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, svg, penpot, pdf, pdf-cmyk, cmyk-tiff, pptx, html, avif, tiff, eps, ico, mp4, webm, gif, apng, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| piece | select |  |
| arrangement | select |  |
| ground | select |  |
| heading | longtext |  |
| link | text |  |
| partners | blocks |  |
| joiner | select |  |
| iconShape | select |  |
| logo | asset |  |
| logoShape | select |  |
| logoInk | select |  |
| logoScale | number |  |
| picture | asset |  |
| pictureFraming | vector |  |
| arrive | select |  |
| hold | number |  |
| leave | boolean |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
