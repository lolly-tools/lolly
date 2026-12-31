---
name: lolly-pages
description: Reorder, rotate, extract, delete, merge or split PDF pages, turn images into a PDF, compress embedded PDF images, or place a visible signature on-device using Pages (pages).
---

# Pages (pages)

`pages` is the main on-device PDF utility (`privacy: "on-device"`,
`isolate: true`). It handles page operations, image-to-PDF conversion, image
compression (replacing `compress-pdf`) and visible signing.

Read [the Pages workflow](skill/workflow.md) for MCP, CLI, URL limits and
verification checks. Read [the actual input definitions](reference/inputs.json)
for defaults, conditional fields and limits.

## Choose the right PDF tool

| Need | Tool |
| --- | --- |
| Reorder, rotate, extract, delete, merge, split, images to PDF | `pages` |
| Compress embedded images in a PDF | `pages` (`operation: "compress"`) |
| Add a visible signature, initials, date, Credential or open lock | `pages` (`operation: "sign"`) |
| Legacy standalone PDF compression links | `compress-pdf` (deprecated) |
| Permanently black out sensitive content under verified bars | `redact` |
| Strip metadata only, leaving pages and images untouched | `strip-data` / `lolly prepare` |
| Author a new PDF document from content | `multi-page-pdf` / `doc-studio` |

## Key rules

- Pass local files via `lolly_transform` (`file`) or CLI `--source=<path>`
  (repeat `--source=` to merge multiple PDFs or images). Never pass `--export=`.
- `compress` and `sign` operate **only on the first PDF** in `source`.
- On `sign`, `seal: true` (default) and `lock: true` cannot be combined because
  encryption invalidates the Content Credential; turn one off.
- Saving a PDF again invalidates existing digital signatures inside the file
  (except when `compress` produces no size saving and returns original bytes).
- URL mode cannot carry PDF or image files, and passwords are never stored in
  URLs or tool state.
