# Compress workflow

`compress-pdf` is deprecated (`replacedBy: "pages"`, `listed: false`,
`privacy: "on-device"`, `isolate: true`, format `pdf`). Use `pages` with
`operation: "compress"` for new work.

## 1. Via MCP (`lolly_transform`)

Prefer `pages`:

```json
{
  "toolId": "pages",
  "file": {
    "base64": "<base64-pdf>",
    "name": "scan.pdf",
    "mime": "application/pdf"
  },
  "inputs": {
    "operation": "compress",
    "level": "balanced",
    "grayscale": false
  }
}
```

Legacy `compress-pdf` call (max 24 MiB decoded over MCP; `tool.json` allows
50 MiB locally):

```json
{
  "toolId": "compress-pdf",
  "file": {
    "base64": "<base64-pdf>",
    "name": "scan.pdf",
    "mime": "application/pdf"
  },
  "inputs": {
    "level": "strong",
    "grayscale": true
  }
}
```

## 2. Via local CLI

No input id in `compress-pdf` collides with `RESERVED` flags. Never pass
`--export=`.

```bash
# Recommended replacement:
lolly pages --source=./scan.pdf --operation=compress --level=balanced --output=./scan-compressed.pdf

# Legacy command:
lolly compress-pdf --source=./scan.pdf --level=strong --grayscale=true --output=./scan-compressed.pdf
```

Default output filename is `<base>-compressed.pdf`.

## 3. URL-only / small-model recipe

URL mode **cannot** carry local PDF bytes. A link can only preset `level` and
`grayscale` for a person to drop their PDF locally:

- Preferred: `/t/pages?operation=compress&level=balanced`
- Legacy: `/t/compress-pdf?level=balanced&grayscale=0`

## 4. Privacy, gotchas and verification checklist

1. **Hosted MCP uploads bytes:** hosted servers receive the PDF in memory for
   the call; use local CLI or a local MCP server for private PDFs.
2. **PDF-only check:** `compress-pdf` checks for `%PDF-` within the first 1024
   bytes and accepts a single PDF (unlike `pages`, which accepts multiple files
   and compresses the first PDF).
3. **Images only:** text and vector artwork stay unchanged, so text-heavy PDFs
   with few images see little or no size reduction.
4. **Digital signatures break:** re-saving invalidates existing PDF signatures.
   `compress-pdf` lacks the signed-PDF warning helper that `pages` carries.
5. **Preview budget:** live preview waits `1200` ms (`PREVIEW_BUDGET_MS`); large
   PDFs show pending until `exportFile` finishes (10s hook budget).
6. **No watermark or provenance:** `exportFile` returns `<base>-compressed.pdf`
   with no watermark and no added Content Credential.
7. **Verify before delivery:** compare before/after byte sizes, check image
   legibility at reading zoom, and confirm whether the source was signed.
