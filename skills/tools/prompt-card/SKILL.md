---
name: lolly-prompt-card
description: "Operate the Lolly Prompt Card tool (prompt-card) using its declared inputs and supported output formats."
---

# Prompt Card

Tool ID: `prompt-card`. Tool version: `1.2.0`. Engine range: `^1.0.0`.

Typeset a long prompt into one image for a multimodal model - image input is often cheaper than the same words as text tokens.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, webp, jpg, avif, svg, penpot, pdf, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

This is an on-device utility. File bytes require a separately permitted file route; a share link does not include local uploads.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| text | longtext |  |
| cardStyle | select |  |
| columns | select |  |
| fontFamily | select |  |
| keepLines | boolean |  |
| lineHeight | number |  |
| paraGap | number |  |
| cardTitle | text |  |
| padding | number |  |
| width | number |  |
| height | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
