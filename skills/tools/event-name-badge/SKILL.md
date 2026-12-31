---
name: lolly-event-name-badge
description: "Operate the Lolly Badges tool (event-name-badge) using its declared inputs and supported output formats."
---

# Badges

Tool ID: `event-name-badge`. Tool version: `2.0.0`. Engine range: `^1.293.0`.

Badges, visitor passes and door signs with the name first, and a moving card that says who is speaking.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pdf-cmyk, svg, penpot, png, jpg, webp, avif, tiff, cmyk-tiff, pptx, html, mp4, webm, gif, apng, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: compose.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| piece | select |  |
| side | select |  |
| firstname | text |  |
| lastname | text |  |
| pronouns | text |  |
| jobTitle | text |  |
| company | text |  |
| intro | text |  |
| talk | longtext |  |
| place | text |  |
| backText | longtext |  |
| details | blocks |  |
| tracks | blocks |  |
| headshot | asset |  |
| headshotFraming | vector |  |
| size | select |  |
| eventLook | select |  |
| status | select |  |
| roleColor | color |  |
| background | color |  |
| hole | select |  |
| nameWeight | number |  |
| eventLogo | asset |  |
| eventName | text |  |
| when | text |  |
| eventWeight | number |  |
| showQr | boolean |  |
| url | url |  |
| arrive | select |  |
| hold | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
