---
name: lolly-wordmark
description: "Operate the Lolly Wordmark tool (wordmark) using its declared inputs and supported output formats."
---

# Wordmark

Tool ID: `wordmark`. Tool version: `1.1.0`. Engine range: `^1.214.0`.

Type a word, get a pure-path vector wordmark in the design system font - recipients never need the font installed.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: svg, penpot, emf, eps, eps-cmyk, dxf, pdf, pdf-cmyk, cmyk-tiff, tiff, png, jpeg, webp, avif, svgz, wmf, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| text | text |  |
| style | select |  |
| subheading | text |  |
| font | select |  |
| weight | number |  |
| size | number |  |
| tracking | number |  |
| textCase | select |  |
| features | select |  |
| color | color |  |
| accent | color |  |
| align | select |  |
| padding | number |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
