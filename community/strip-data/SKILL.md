---
name: lolly-strip-data
description: Strip hidden metadata from JPEG, PNG, SVG, PDF and supported audio files, or inspect Office files on-device using Strip Hidden Data (strip-data), now folded into Verify.
---

# Strip Hidden Data (strip-data)

`strip-data` is **deprecated** (`listed: false`) and folded into **Verify**
(`/#/verify`) in the web app. The tool ID remains available for CLI scripts and
MCP `lolly_transform`.

Read [the Strip Hidden Data workflow](skill/workflow.md) for format rules,
Office limits, CLI/MCP examples and verification checks. Read
[the actual input definitions](reference/inputs.json) for defaults and accepted
extensions.

## Choose the right privacy tool

| Need | Tool |
| --- | --- |
| Remove metadata from images, SVG, PDF or audio (CLI/MCP) | `strip-data` (or `/#/verify` in web app) |
| Scrub text/JSON/YAML/HAR/ZIP or remove DOCX properties by CLI | `lolly prepare` |
| Permanently black out words, faces or regions in image/SVG/PDF | `redact` (`lolly_redact`) |
| Reorder, compress or sign PDF pages | `pages` |

## Key rules

- Pass files via `lolly_transform` (`file`) or CLI `--source=<path>` (supports
  stdin `--source=-`). Never pass `--export=` on the CLI.
- Image pixels (JPEG/PNG), SVG painting tags and audio streams stay unchanged;
  only metadata segments/chunks/tags are removed, followed by a residual check.
- PDF cleaning removes document info and XMP packets only: **attachments, form
  values and scripts remain**, and re-saving invalidates digital signatures.
- Only supported `.docx` files allow selected property removal, and only from
  a live inspection; all other Office files are inspect-only. Prefer
  `lolly prepare report.docx --strip-hidden-data` on the CLI.
- URL mode cannot carry local files. Invisible watermarks are unaffected.
