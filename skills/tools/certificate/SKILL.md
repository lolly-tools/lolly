---
name: lolly-certificate
description: "Operate the Lolly Certificate tool (certificate) using its declared inputs and supported output formats."
---

# Certificate

Tool ID: `certificate`. Tool version: `1.3.0`. Engine range: `^1.293.0`.

Completion and award certificates: eight styles, print and social sizes, and motion - one name at a time, or a roster from a CSV.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pdf-cmyk, svg, penpot, png, jpg, webp, tiff, cmyk-tiff, mp4, webm, gif, apng, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| certKind | select | k |
| firstname | text |  |
| lastname | text |  |
| awardtopic | text |  |
| awarddate | date |  |
| style | select | st |
| pageSize | select | ps |
| motion | select | mo |
| presenter | text |  |
| presenterTitle | text |  |
| company | text |  |
| brandLogo | boolean |  |
| logoStyle | select | lv |
| seal | boolean | se |
| sealStyle | select | ss |
| serial | text |  |
| accent | color |  |
| color | color |  |
| background | color |  |
| language | select | ln |
| heading | text |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
