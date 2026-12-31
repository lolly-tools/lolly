# Pages workflow

`pages` runs on-device (`privacy: "on-device"`, `isolate: true`, formats `pdf`
and `zip`) via `exportFile`. Accepted files: PDF plus PNG, JPEG, WebP, GIF, AVIF,
HEIC, HEIF, BMP and TIFF (up to 100 MiB locally; 24 MiB decoded over MCP).

## 1. Via MCP (`lolly_transform`)

Use `lolly_transform` for single-file page operations or compression:

```json
{
  "toolId": "pages",
  "file": {
    "base64": "<base64-pdf>",
    "name": "report.pdf",
    "mime": "application/pdf"
  },
  "inputs": {
    "operation": "compress",
    "level": "balanced",
    "grayscale": false
  }
}
```

Rotate or extract selected pages on one PDF:

```json
{
  "toolId": "pages",
  "file": {
    "base64": "<base64-pdf>",
    "name": "report.pdf",
    "mime": "application/pdf"
  },
  "inputs": {
    "operation": "rotate",
    "pages": "1-3,7",
    "rotation": "90"
  }
}
```

`lolly_transform` takes one `file` object and returns one file resource. For
multi-file `merge`, multi-range `split` or password-locked `sign`, use the local
CLI or the web app.

## 2. Via local CLI

No input id in `pages` collides with `RESERVED` flags. Never pass `--export=`.

```bash
# Compress (replaces deprecated compress-pdf):
lolly pages --source=./report.pdf --operation=compress --level=strong --grayscale=true --output=./report-compressed.pdf

# Merge multiple PDFs and images (repeat --source=):
lolly pages --source=./a.pdf --source=./scan.jpg --operation=merge --imagePageSize=a4 --imageMargin=10 --output=./merged.pdf

# Rotate, extract or delete specific 1-based pages/ranges:
lolly pages --source=./report.pdf --operation=extract --pages=1-3,7,10- --output=./extract.pdf
lolly pages --source=./report.pdf --operation=rotate --pages=2 --rotation=180 --output=./rotated.pdf

# Split comma-separated ranges into separate PDFs:
lolly pages --source=./report.pdf --operation=split --pages=1-2,3-5

# Sign with an image or drawn ink (default seal=true adds a Content Credential):
lolly pages --source=./contract.pdf --operation=sign --signature=./sig.png --signaturePage=1 --signatureDate=true --seal=true --output=./contract-signed.pdf
```

Default output names: `<base>-<operation>.pdf`, `<base>-compressed.pdf`,
`<base>-signed.pdf`, `<base>-pages-<range>...pdf` (`split`), or `<base>.pdf`
when all inputs are images with `reorder` or `merge`.

## 3. URL-only / small-model recipe

URL mode **cannot** carry private PDFs or images, and never accepts open
passwords. A link can preselect the operation and harmless options:

- Compress: `/t/pages?operation=compress&level=balanced`
- Sign: `/t/pages?operation=sign&signaturePage=1`
- Rotate: `/t/pages?operation=rotate&rotation=90&pages=1-`

Ask the person to drop their files inside `/t/pages` locally.

## 4. Privacy, gotchas and verification checklist

1. **First-PDF rule:** `compress` and `sign` operate only on the first PDF in
   `source`; extra PDFs and images are ignored.
2. **Digital signatures break on re-save:** every modifying operation logs a
   warning when an existing digital signature is present. Exception: when
   `compress` yields no size reduction, original bytes return unchanged.
3. **Bookmarks, forms and encryption:** rotating one PDF keeps bookmarks and
   form fields; `reorder`, `extract`, `delete`, `merge` and `split` create a
   new PDF without them, and internal links stop working. Encrypted PDFs and
   XFA forms are refused.
4. **Image conversion details:** WebP/HEIC/GIF/AVIF/BMP/TIFF and animated PNGs
   convert to still PNG first via `host.images`. Camera orientation is applied,
   photo metadata/location and trailing extra pictures are left out.
5. **Sign gotchas:** `seal: true` (default) and `lock: true` fail together
   because encryption invalidates Content Credentials. Visible signatures are
   not regulated e-signatures. Password lock requires a download-time password
   (`ctx.opts.password`), never stored in tool state. If credential signing
   fails once, `pages` throws `SEAL_REFUSED` and saves a plain signed copy only
   on retry (or pass `seal: false`).
6. **Compress caveat:** only embedded images are recompressed; text and vector
   graphics stay unchanged. Preview waits `1200` ms; large jobs finish on export.
7. **No watermark on transforms:** `exportFile` never watermarks; only `sign`
   with `seal: true` adds a Content Credential.
8. **Verify before delivery:** check page count, orientation, file size change
   (on `compress`), signature placement (on `sign`) and any stderr warnings.
