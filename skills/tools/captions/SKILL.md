---
name: lolly-captions
description: "Operate the Lolly Captions tool (captions) using its declared inputs and supported output formats."
---

# Captions

Tool ID: `captions`. Tool version: `1.1.1`. Engine range: `>=1.261.0 <2.0.0`.

Subtitles for a clip - turn its speech into text on device or drop in an SRT/VTT file, and export burned-in frames plus .srt and .vtt.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: png, svg, penpot, srt, vtt, ttml, scc, json, jpg, webp, svgz, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| media | asset |  |
| transcript | longtext |  |
| style | select |  |
| position | select |  |
| fontSize | number |  |
| color | color |  |
| background | color |  |
| maxLines | number |  |
| showTimecodes | boolean |  |
| burnIn | boolean |  |
| time | number | t |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
