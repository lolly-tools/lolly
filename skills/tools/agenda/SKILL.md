---
name: lolly-agenda
description: "Operate the Lolly Agenda tool (agenda) using its declared inputs and supported output formats."
---

# Agenda

Tool ID: `agenda`. Tool version: `1.8.0`. Engine range: `^1.293.0`.

Turn one programme into branded screens, interactive web pages, animated overviews, PowerPoint slides and calendars.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pdf-cmyk, svg, penpot, png, jpg, webp, ics, html, mp4, webm, pptx, zip, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| title | text |  |
| subtitle | text |  |
| pageSize | select |  |
| footer | text |  |
| logo | asset |  |
| sessions | table | ss |
| layout | select | ly |
| style | select |  |
| strictPalette | boolean |  |
| backdrop | select |  |
| motion | select |  |
| now | datetime-local |  |
| tz | text |  |
| showSpeakers | boolean |  |
| showRooms | boolean |  |
| brandLogo | boolean |  |
| compact | boolean |  |
| plenaryLabel | text |  |
| nowLabel | text |  |
| nextLabel | text |  |
| roomFilter | text |  |
| trackFilter | text |  |
| eventDay | date |  |
| message | text |  |
| distance | select |  |
| dwell | number |  |
| panSpeed | number |  |
| backgroundImage | asset |  |
| backgroundIntensity | number |  |
| variation | number |  |
| clockMode | select |  |
| pptxMode | select |  |
| kitVideo | boolean |  |
| eventId | text |  |
| sceneOrder | longtext |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
