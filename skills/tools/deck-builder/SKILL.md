---
name: lolly-deck-builder
description: "Operate the Lolly Deck tool (deck-builder) using its declared inputs and supported output formats."
---

# Deck

Tool ID: `deck-builder`. Tool version: `2.0.0`. Engine range: `^1.293.0`.

Make a slide deck in one of four designed looks, or place everything yourself. Edit on the slide, then export PowerPoint, PDF or a video with matching motion.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pptx, pdf, mp4, webm, gif, webp-anim. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| look | select |  |
| size | select |  |
| transition | select |  |
| transitionSpeed | number |  |
| slideDuration | number |  |
| loop | select |  |
| focusSlide | number |  |
| theme | select |  |
| pageNumbers | boolean |  |
| brandLogo | boolean |  |
| footerText | text |  |
| fitText | boolean |  |
| typeControls | boolean |  |
| h1On | boolean |  |
| h2On | boolean |  |
| h3On | boolean |  |
| ulOn | boolean |  |
| olOn | boolean |  |
| quoteOn | boolean |  |
| codeOn | boolean |  |
| tableOn | boolean |  |
| h1Size | number |  |
| h1Weight | select |  |
| h1Font | select |  |
| h2Size | number |  |
| h2Weight | select |  |
| h2Font | select |  |
| h3Size | number |  |
| h3Weight | select |  |
| h3Font | select |  |
| ulSize | number |  |
| ulWeight | select |  |
| ulFont | select |  |
| olSize | number |  |
| olWeight | select |  |
| olFont | select |  |
| quoteSize | number |  |
| quoteWeight | select |  |
| quoteFont | select |  |
| codeSize | number |  |
| codeWeight | select |  |
| codeFont | select |  |
| tableSize | number |  |
| tableWeight | select |  |
| tableFont | select |  |
| customCss | longtext |  |
| deck | blocks |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
