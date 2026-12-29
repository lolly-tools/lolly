---
name: lolly-wayfinding-signage
description: "Operate the Lolly Signage tool (wayfinding-signage) using its declared inputs and supported output formats."
---

# Signage

Tool ID: `wayfinding-signage`. Tool version: `1.8.0`. Engine range: `^1.358.0`.

Directional, notice, hours, room, aisle, price, promotion, funded project and safety signs at any size. Print and screen ready.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pdf-cmyk, svg, penpot, dxf, png, jpg, webp, avif, tiff, cmyk-tiff, emf, mp4, webm, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| kind | select |  |
| size | select |  |
| distance | select |  |
| distanceMetres | number |  |
| heading | text |  |
| eventName | text |  |
| directions | blocks |  |
| body | longtext |  |
| hours | blocks |  |
| contact | text |  |
| roomNumber | text |  |
| roomDetail | text |  |
| aisleCode | text |  |
| aisleItems | longtext |  |
| priceItem | text |  |
| priceDollars | text |  |
| unitPrice | text |  |
| promoTag | text |  |
| promoHeadline | text |  |
| promoDetail | longtext |  |
| validFrom | text |  |
| validTo | text |  |
| legalLine | text |  |
| projectTitle | text |  |
| projectSummary | longtext |  |
| projectCompletion | text |  |
| cofunders | blocks |  |
| safetyClass | select |  |
| safetySymbol | asset |  |
| safetyMessage | longtext |  |
| eventLogo | asset |  |
| background | color |  |
| accent | color |  |
| signLook | select |  |
| ground | select |  |
| layout | select |  |
| cornerStyle | select |  |
| density | select |  |
| textWeight | number |  |
| motionStyle | select |  |
| signMotion | boolean |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
