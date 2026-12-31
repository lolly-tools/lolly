# Strip Hidden Data workflow

`strip-data` is deprecated (`listed: false`, `privacy: "on-device"`,
`isolate: true`, max 50 MiB locally; 24 MiB decoded over MCP). In the web app,
use **Verify** (`/#/verify`). On the CLI, `lolly prepare` handles DOCX property
removal and text/data scrubbing with no tool or catalog needed.

## 1. Via MCP (`lolly_transform`)

```json
{
  "toolId": "strip-data",
  "file": {
    "base64": "<base64-image-audio-or-pdf>",
    "name": "photo.jpg",
    "mime": "image/jpeg"
  }
}
```

Use `lolly_transform` for JPEG, PNG, SVG, PDF and supported audio (`m4a`/MP4,
`wav`, `mp3`, `flac`, `opus`/Ogg). Do not rely on `strip-data` over MCP for
DOCX property edits: `exportFile` requires `properties` rows keyed to the
current in-memory inspection (`officeSourceKey`).

## 2. Via local CLI

No input id in `strip-data` collides with `RESERVED` flags. Never pass
`--export=`. Output container follows the input file (`<base>-clean.<ext>`).

```bash
# Strip JPEG, PNG, SVG, PDF or supported audio:
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
lolly strip-data --source=./track.mp3 --output=./track-clean.mp3
cat ./report.pdf | lolly strip-data --source=- > ./report-clean.pdf

# Preferred for DOCX property removal and text/JSON/YAML/HAR/ZIP scrubbing:
lolly prepare ./report.docx --strip-hidden-data --output=./report-clean.docx
```

## 3. URL-only / small-model recipe

URL mode **cannot** carry local files. Direct the person to open `/#/verify`
(current web surface) or `/t/strip-data` (legacy link) and drop their file
locally.

## 4. Privacy, gotchas and verification checklist

1. **What gets stripped (lossless):**
   - JPEG: drops `APP1` (EXIF/XMP), `APP2` (ICC), `APP13` (IPTC/Photoshop) and
     `COM`; keeps `APP0` and image scan data. Residual scan rejects `APP1`-`APP15`
     and `COM` before SOS.
   - PNG: drops `tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME` and `caBX`.
   - SVG: drops comments, `<metadata>`, DOCTYPE/PI noise and editor-private
     namespaces/elements/attributes; strips metadata from embedded JPEG/PNG
     images while leaving other embedded image formats unchanged.
   - Audio: copies sound bytes untouched and removes tags and Content
     Credentials; MP4 files with video keep `video/mp4`. RF64 WAV, Ogg Vorbis,
     multi-page Opus tags and fragmented MP4 with mid-stream tags are refused.
2. **PDF limits:** removes document info and XMP packets only via
   `host.pdf.strip` (and shows accessibility checks in preview). Attachments,
   form values and scripts remain. Re-saving invalidates digital signatures
   (logged as warning).
3. **Office limits:** inspection cap is 32 MiB. Only supported `.docx` files
   allow removing selected core/custom properties (`<base>-prepared.docx`);
   `.pptx`, `.xlsx`, macro-enabled and legacy binary Office files are
   inspect-only.
4. **Unrecognised files pass through:** files outside JPEG/PNG/SVG/PDF/audio/Office
   are returned untouched under `<base>-clean`. Confirm the file type is
   supported before trusting a `-clean` filename.
5. **Fail-loud residual check:** JPEG, PNG, SVG and audio exports throw and
   write no file if removable metadata remains.
6. **No watermark, provenance or watermark removal:** `exportFile` adds no
   watermark or Content Credential, and does not detect or remove invisible
   whole-image watermarks.
7. **Hosted MCP uploads bytes:** use local CLI or a local MCP server for
   private files.
