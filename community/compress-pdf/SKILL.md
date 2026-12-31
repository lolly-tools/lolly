---
name: lolly-compress-pdf
description: Legacy on-device PDF image compressor (compress-pdf), deprecated and replaced by Pages (pages) with operation "compress".
---

# Compress (compress-pdf)

`compress-pdf` is **deprecated** (`replacedBy: "pages"`, `listed: false`).
Prefer `pages` with `operation: "compress"` for all new calls, scripts and
links. Use `compress-pdf` only when maintaining legacy links or commands.

Read [the Compress workflow](skill/workflow.md) for MCP, CLI, URL limits and
verification checks. Read [the actual input definitions](reference/inputs.json)
for defaults and limits.

## Choose the right PDF tool

| Need | Tool |
| --- | --- |
| Compress embedded PDF images (recommended) | `pages` (`operation: "compress"`) |
| Legacy standalone PDF compression links | `compress-pdf` (deprecated) |
| Permanently black out sensitive content | `redact` |
| Remove PDF metadata without recompressing images | `strip-data` / `lolly prepare` |

## Key rules

- Recompresses **embedded images only**; text and vector graphics stay intact.
- Levels: `light`, `balanced` (default) or `strong`; optional `grayscale: true`
  drops image colour for extra savings on scans.
- Pass PDF bytes via `lolly_transform` (`file`) or CLI `--source=./file.pdf`.
  Never pass `--export=` on the CLI because transform tools follow input bytes.
- Re-saving a PDF breaks any existing digital signature inside the file.
  Unlike `pages`, `compress-pdf` does not emit the signed-PDF warning helper.
- URL mode cannot carry PDF bytes; use local CLI or a local MCP server for
  confidential PDFs.
