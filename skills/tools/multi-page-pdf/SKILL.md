---
name: lolly-multi-page-pdf
description: "Operate the Lolly Booklet tool (multi-page-pdf) using its declared inputs and supported output formats."
---

# Booklet

Tool ID: `multi-page-pdf`. Tool version: `1.4.0`. Engine range: `^1.358.0`.

Build a multi-page PDF - a cover, flowing content blocks, and a back page. Use Doc Studio for rich document editing.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pptx, svg, penpot, md, svgz. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| brandLogo | boolean |  |
| pageSize | select |  |
| theme | select |  |
| accent | color |  |
| bodyWeight | number |  |
| headingWeight | number |  |
| coverTitle | text |  |
| coverSubtitle | text |  |
| coverText | longtext |  |
| coverLogo | asset |  |
| coverLogoSize | select |  |
| coverImage | asset |  |
| coverImageFraming | vector |  |
| coverBg | color |  |
| content | blocks |  |
| backBg | color |  |
| backHeading | text |  |
| backText | longtext |  |
| backCompany | text |  |
| backEmail | text |  |
| backPhone | text |  |
| backWebsite | text |  |
| aboutHeading | text |  |
| aboutText | longtext |  |
| backImage | asset |  |
| backImageFraming | vector |  |
| backLogoSize | select |  |
| width | number |  |
| height | number |  |
| ground | select |  |
| density | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
