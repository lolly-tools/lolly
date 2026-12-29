---
name: lolly-card-deck
description: "Operate the Lolly Card Deck tool (card-deck) using its declared inputs and supported output formats."
---

# Card Deck

Tool ID: `card-deck`. Tool version: `1.0.0`. Engine range: `^1.358.0`.

Design a 54-card playing deck from your design system - illustrations, catalog icons, emoji or display type across eight styles, ready as a Print PDF with colour bars and cut lines, or animated as shuffling and dealing loops.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf-cmyk, pdf, svg, penpot, png, webp, jpg, tiff, cmyk-tiff, mp4, webm, gif, apng, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| layoutMode | select | v |
| sheetPage | number |  |
| targetRank | select | r |
| targetSuit | select | u |
| heading | text |  |
| subheading | text |  |
| brandLogo | boolean |  |
| theme | select | st |
| suitPalette | select |  |
| backStyle | select |  |
| indexStyle | select |  |
| artMode | select | am |
| emojiTheme | select |  |
| image | asset |  |
| backImage | asset |  |
| cutLines | boolean |  |
| sheetMarks | boolean |  |
| cornerRadiusMm | number |  |
| motion | select | m |
| speed | number |  |
| seed | number |  |
| accent | color |  |
| background | color |  |
| color | color |  |
| ground | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
