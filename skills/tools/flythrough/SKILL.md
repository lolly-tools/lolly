---
name: lolly-flythrough
description: "Operate the Lolly Flythrough tool (flythrough) using its declared inputs and supported output formats."
---

# Flythrough

Tool ID: `flythrough`. Tool version: `0.3.1`. Engine range: `^1.0.0`.

Fly a 3D camera through a screenshot. The picture lifts into layers at real depth; a timeline of poses animates the move. Export as video.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, webm, mp4, gif, avif, tiff, webp-anim, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| shot | asset | sh |
| move | select | m |
| duration | number | sec |
| loop | boolean | lp |
| holdFrame | boolean | hold |
| framePosition | number | at |
| background | color | bg |
| iso | boolean | iso |
| reverse | boolean | rev |
| light | number | lt |
| shadow | number | sd |
| floor | number | fl |
| floorViewport | boolean | flv |
| poses | blocks | ps |
| camera | text | kf |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
