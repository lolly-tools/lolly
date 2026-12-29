---
name: lolly-street-map
description: "Operate the Lolly Street Map tool (street-map) using its declared inputs and supported output formats."
---

# Street Map

Tool ID: `street-map`. Tool version: `0.8.0`. Engine range: `^1.0.0`.

Clean vector maps of any city, from a few streets to a whole region. Viewed areas stay saved for offline use.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: svg, penpot, emf, dxf, pdf, pdf-cmyk, png, jpg, webp, avif, tiff, eps, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| city | text |  |
| view | text |  |
| theme | select |  |
| background | color |  |
| transparentBg | boolean |  |
| frame | select |  |
| heading | text |  |
| subheading | text |  |
| showTitle | boolean |  |
| showCoordinates | boolean |  |
| showScale | boolean |  |
| showCompass | boolean |  |
| showCredit | boolean |  |
| majorRoadWeight | number |  |
| minorRoadWeight | number |  |
| roadColor | color |  |
| showWater | boolean |  |
| waterWeight | number |  |
| waterColor | color |  |
| showBuildings | boolean |  |
| buildingColor | color |  |
| showParks | boolean |  |
| parkColor | color |  |
| showRail | boolean |  |
| railColor | color |  |
| route | longtext |  |
| routeColor | color |  |
| routeWidth | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
