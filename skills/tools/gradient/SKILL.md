---
name: lolly-gradient
description: "Operate the Lolly Gradient tool (gradient) using its declared inputs and supported output formats."
---

# Gradient

Tool ID: `gradient`. Tool version: `1.5.0`. Engine range: `^1.0.0`.

Six ways to build a gradient from the design system swatches: Blend, Subdivide, Mesh, Warp, Flow and Field, which has sixteen GPU effects. Export stills or video loops.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: svg, penpot, png, jpg, webp, avif, webm, mp4, gif, pdf, tiff, webp-anim, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| count | number |  |
| color1 | color |  |
| color2 | color |  |
| color3 | color |  |
| color4 | color |  |
| color5 | color |  |
| color6 | color |  |
| mode | select |  |
| blend | select |  |
| pos1 | vector |  |
| pos2 | vector |  |
| pos3 | vector |  |
| pos4 | vector |  |
| pos5 | vector |  |
| pos6 | vector |  |
| rows | number |  |
| cols | number |  |
| curvature | number |  |
| detail | number |  |
| meshData | text |  |
| spread | number |  |
| blur | number |  |
| grain | number |  |
| grainBlend | select |  |
| animate | boolean |  |
| distance | number |  |
| speed | number |  |
| flowSpeed | number |  |
| waveScale | number |  |
| waveAmp | number |  |
| angle | number |  |
| seed | number |  |
| eventLook | select |  |
| speakerSide | select |  |
| effect | select |  |
| background | color |  |
| brandInfluence | select |  |
| intensity | number |  |
| density | number |  |
| scale | number |  |
| rotation | number |  |
| fieldSpeed | number |  |
| phase | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
