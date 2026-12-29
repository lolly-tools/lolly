---
name: lolly-claim
description: "Operate the Lolly Claim tool (claim) using its declared inputs and supported output formats."
---

# Claim

Tool ID: `claim`. Tool version: `2.0.3`. Engine range: `^1.104.0`.

Claim your name on any media - image, PDF, video or audio. Stamp your author, copyright and licence as Content Credentials, on your device.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, avif, tiff, gif, svg, penpot, pdf, mp4, webm, m4a, mp3, wav, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: c2pa. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| files | file |  |
| creator | text |  |
| copyright | text |  |
| license | select |  |
| contact | text |  |
| title | text |  |
| durableMark | boolean |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
