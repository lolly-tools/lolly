---
name: lolly-countdown-timer
description: "Operate the Lolly Countdown tool (countdown-timer) using its declared inputs and supported output formats."
---

# Countdown

Tool ID: `countdown-timer`. Tool version: `1.2.0`. Engine range: `^1.356.0`.

Run a live timer or make a branded countdown video for an event.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: html, png, webm, mp4, bmp, jxl, jxl-lossless. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| timerMode | select |  |
| eventLook | select |  |
| motionStyle | select |  |
| eventName | text |  |
| subheading | text |  |
| aspect | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

Read [the declared examples](reference/examples.json) for reproducible starting inputs from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
