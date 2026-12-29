---
name: lolly-3d-studio
description: "Operate the Lolly 3D Studio tool (3d-studio) using its declared inputs and supported output formats."
---

# 3D Studio

Tool ID: `3d-studio`. Tool version: `0.18.0`. Engine range: `>=1.359.0`.

Build a landscape or stage SVG artwork, type and 3D models. Choose lighting and camera motion for a still or a looping clip.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, jpg, webp, avif, tiff, webm, mp4, gif, apng, webp-anim, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| source | select |  |
| primitive | select |  |
| artwork | asset |  |
| modelAsset | asset |  |
| words | longtext |  |
| landscape | select |  |
| controls | select |  |
| modelFormat | select |  |
| daylight | select |  |
| shading | select |  |
| photoStyle | select |  |
| shadeDark | color |  |
| shadeLight | color |  |
| worldSeed | number |  |
| mist | number |  |
| relief | number |  |
| sceneryGrain | number |  |
| wordFont | select |  |
| wordWeight | number |  |
| wordPose | select |  |
| wordAlign | select |  |
| wordTracking | number |  |
| wordLineHeight | number |  |
| collectionName | text |  |
| activeSubject | number |  |
| subjects | blocks |  |
| activeObject | number |  |
| objects | blocks |  |
| shape | vector |  |
| curveDetail | select |  |
| rotation | vector |  |
| position | vector |  |
| transform | vector |  |
| materialMode | select |  |
| materials | blocks |  |
| colorA | color |  |
| finishA | select |  |
| materialSlotA | text |  |
| colorB | color |  |
| finishB | select |  |
| materialSlotB | text |  |
| glow | number |  |
| surfaceFinishes | boolean |  |
| faceFinishA | select |  |
| bevelFinishA | select |  |
| sideFinishA | select |  |
| faceFinishB | select |  |
| bevelFinishB | select |  |
| sideFinishB | select |  |
| studio | select |  |
| drama | number |  |
| softness | number |  |
| exposure | number |  |
| lights | blocks |  |
| lightLevels | vector |  |
| keyPosition | vector |  |
| keyColor | color |  |
| fillPosition | vector |  |
| fillColor | color |  |
| rimPosition | vector |  |
| rimColor | color |  |
| coolColor | color |  |
| warmColor | color |  |
| outputMode | select |  |
| backdrop | select |  |
| background | color |  |
| background2 | color |  |
| backdropImage | asset |  |
| backdropStrength | number |  |
| floor | select |  |
| floorColor | color |  |
| shadowOpacity | number |  |
| pedestal | boolean |  |
| environment | select |  |
| environmentImage | asset |  |
| environmentBackground | boolean |  |
| environmentBlur | number |  |
| environmentIntensity | number |  |
| environmentRotation | number |  |
| sceneryLens | select |  |
| sceneryVantage | select |  |
| sceneryDof | select |  |
| sceneryCamera | vector |  |
| camera | vector |  |
| projection | select |  |
| target | vector |  |
| depthOfField | boolean |  |
| aperture | number |  |
| focusDistance | number |  |
| atmosphere | boolean |  |
| atmosphereForms | select |  |
| atmosphereSpread | number |  |
| atmosphereCount | number |  |
| seed | number |  |
| journey | select |  |
| motion | select |  |
| motionAmount | number |  |
| motionRest | number |  |
| turnDegrees | number |  |
| playClip | boolean |  |
| clipIndex | number |  |
| cameraMotion | select |  |
| cameraAmount | number |  |
| cameraKeys | blocks |  |
| cameraEase | select |  |
| cameraLoop | boolean |  |
| lightMotion | select |  |
| lightMotionAmount | number |  |
| travel | number |  |
| duration | number |  |
| collectionSize | vector |  |
| samples | number |  |
| videoSamples | number |  |
| screenEffect | select |  |
| screenDetail | number |  |
| screenColors | number |  |
| screenDither | number |  |
| screenPalette | select |  |
| crtScanlines | number |  |
| crtCurvature | number |  |
| crtAberration | number |  |
| crtGrille | number |  |
| crtBloom | number |  |
| crtFlicker | number |  |
| crtHumBar | number |  |
| crtJitter | number |  |
| crtSpeed | number |  |
| studioRef | text |  |
| studioOverrides | longtext |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
