---
name: lolly-email
description: "Operate the Lolly Email tool (email) using its declared inputs and supported output formats."
---

# Email

Tool ID: `email`. Tool version: `1.4.0`. Engine range: `^1.358.0`.

A mail window mock-up for slides and walkthroughs, or a sendable newsletter, offer or announcement exported as table-based HTML, plain text and a ZIP bundle.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, svg, pdf, jpeg, webp, mp4, webm, gif, html, txt, zip, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| kind | select |  |
| from | text |  |
| to | text |  |
| heading | text |  |
| preheader | text |  |
| body | longtext |  |
| stories | table |  |
| tiles | table |  |
| tileColumns | select |  |
| tileRowCap | number |  |
| headerMode | select |  |
| headerImage | text |  |
| headerAsset | asset |  |
| headerAlt | text |  |
| ctaLabel | text |  |
| ctaUrl | text |  |
| mergeFields | text |  |
| legal | longtext |  |
| organisation | text |  |
| address | text |  |
| unsubscribe | text |  |
| senderManaged | boolean |  |
| sentAt | text |  |
| attachments | text |  |
| status | select |  |
| style | select |  |
| orientation | select |  |
| accent | color |  |
| background | color |  |
| ink | color |  |
| ground | select |  |
| density | select |  |
| layout | select |  |
| motion | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
