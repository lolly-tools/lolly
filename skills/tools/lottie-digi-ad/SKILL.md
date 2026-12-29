---
name: lolly-lottie-digi-ad
description: "Operate the Lolly Lottie Ad tool (lottie-digi-ad) using its declared inputs and supported output formats."
---

# Lottie Ad

Tool ID: `lottie-digi-ad`. Tool version: `1.0.4`. Engine range: `^1.0.0`.

Build animated ads from layered scenes, each carrying a Lottie motion asset, for any standard size.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: mp4, gif, webm, apng, png, svg, penpot, svg-anim, webp, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| size | select |  |
| animated | boolean |  |
| motion | select |  |
| transDur | number |  |
| speed | number |  |
| loop | select |  |
| scenes | blocks |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
