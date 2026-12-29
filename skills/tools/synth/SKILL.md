---
name: lolly-synth
description: "Operate the Lolly Synth tool (synth) using its declared inputs and supported output formats."
---

# Synth

Tool ID: `synth`. Tool version: `0.2.5`. Engine range: `^1.214.0`.

A visual instrument you play. The picture moves to your pointer, a music track and a MIDI controller. Export a still or a join-free loop.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, webm, mp4, gif, apng, avif, tiff, webp-anim, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| scene | select |  |
| symmetry | number |  |
| audio | asset |  |
| text | text |  |
| logo | asset |  |
| particles | number |  |
| live | boolean |  |
| color1 | color |  |
| color2 | color |  |
| color3 | color |  |
| rampRotate | number |  |
| intensity | number |  |
| speed | number |  |
| seed | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
