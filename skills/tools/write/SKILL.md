---
name: lolly-write
description: Open, edit and export plain text or Markdown documents on-device using Write (write), with live preview, line focus and local English writing checks.
---

# Write (write)

`write` is an on-device plain text and Markdown editor built on the shared Text
workspace. It runs with `privacy: "on-device"` and `isolate: true`, opens
directly in writing mode, and emits plain text or Markdown bytes via
`exportFile`.

Read [the Write workflow](skill/workflow.md) for MCP/CLI examples, limits and
verification checks. Read [the actual input definitions](reference/inputs.json)
for defaults and types.

## Choose the right text or document tool

| Need | Tool |
| --- | --- |
| Edit plain text or Markdown files on-device (`.txt`, `.md`, `.markdown`) | `write` |
| Render branded multi-page PDF, DOCX, ODT, HTML or PPTX from Markdown | `doc-studio` |
| Render a branded one-page memo or handout from short Markdown | `brief` |
| Inspect/transform text, logs, code, emoji or ASCII lettering | `text-helper` |

## Key rules

- `render.export` is `false` and `render.urlSync` is `false`: `write` produces
  only `html` for its interactive workspace and returns file bytes through
  `exportFile` (not image/PDF exports).
- Set `body` to the document text and `language` to `"markdown"` for
  `text/markdown;charset=utf-8` output (default filename `Untitled.md`), or
  leave `"plain"` for `text/plain;charset=utf-8` (`Untitled.txt`).
- Pass JSON `{"name":"notes.md"}` in `source` to set the download filename;
  invalid JSON falls back cleanly to the default filename.
- No input ids collide with `RESERVED`.
- Shared Text workspace limit: UTF-8 files up to **4 MiB**. Local Writing
  check scans up to **50,000 characters** and shows up to **100 suggestions**
  (ignoring Markdown code and link destinations); those hints are not a full
  grammar checker.
