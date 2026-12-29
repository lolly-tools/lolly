---
name: lolly-clean
description: "Operate the Lolly Clean tool (clean) using its declared inputs and supported output formats."
---

# Clean

Tool ID: `clean`. Tool version: `1.1.1`. Engine range: `^1.0.0`.

Clean a voice recording, trim edge silence and set its loudness on your device.

Use the declared input IDs or URL aliases below. Describe unfamiliar fields and validate structured inputs. Render known simple inputs directly. Read warnings before delivery and explain any unresolved issue.

Declared output formats: wav, mp3, m4a, opus, mp4, webm. The connected surface may support a subset; check its capabilities.

Required host APIs: none. Device capabilities: none.

This is an on-device utility. File bytes require a separately permitted file route; a share link does not include local uploads.

## Inputs

| ID | Type | URL alias |
| --- | --- | --- |
| source | file |  |
| denoise | select |  |
| repairNoise | select |  |
| repairHum | select |  |
| repairDeEss | select |  |
| repairDeclick | boolean |  |
| repairDereverb | select |  |
| normalize | select |  |
| trimSilence | boolean |  |
| audioFormat | select |  |

Read [the full input definitions](reference/inputs.json) for choices, defaults, limits, nested fields and conditional controls. These definitions come from this tool version.

## Review

Inspect the rendered result for clipping, readability and fidelity to the supplied content. Recheck the affected output after an edit. Return the editable source or link when the person will continue editing. Do not claim that validation proves visual quality.

A skill supplies guidance only. The connection determines available operations and access. Confirm the tool and document identity before acting; preserve the open document's effective design system. Never infer live layer editing from this manifest.
