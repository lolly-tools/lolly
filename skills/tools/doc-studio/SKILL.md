---
name: lolly-doc-studio
description: "Operate the Lolly Doc Studio tool (doc-studio) using its declared inputs and supported output formats."
---

# Doc Studio

Tool ID: `doc-studio`. Tool version: `1.6.0`. Engine range: `^1.358.0`.

Write a multi-page document on the canvas - rich text, headings, tables and inserted Lolly renders that flow onto pages and export as a PDF.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: pdf, pptx, svg, penpot, md, docx, odt, html, svgz. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| pageSize | select |  |
| docTitle | text |  |
| sourceAuthor | text |  |
| font | select |  |
| accent | color |  |
| theme | select |  |
| pageNumbers | boolean |  |
| columns | select | col |
| content | longtext |  |
| width | number |  |
| height | number |  |
| ground | select |  |
| density | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
