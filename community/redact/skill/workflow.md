# Redact workflow

`redact` rebuilds JPEG, PNG, WebP, SVG or PDF files (`privacy: "on-device"`,
max 50 MiB locally; 24 MiB decoded over MCP). All bar styles (`solid`,
`branded` labelled Tinted, and `stamped`) are 100% opaque.

## 1. Via MCP (`lolly_redact`)

Prefer `lolly_redact` over generic `lolly_transform`:

```json
{
  "file": {
    "base64": "<base64-pdf>",
    "name": "contract.pdf",
    "mime": "application/pdf"
  },
  "bars": [
    { "page": 1, "x": 40, "y": 60, "w": 200, "h": 24 },
    { "page": 2, "x": 40, "y": 100, "w": 120, "h": 14 }
  ],
  "quantise": true,
  "grayscale": false,
  "resign": false
}
```

Or pass a reusable `instructions` query string (`bars=1,40,60,200,24~2,40,100,120,14&quantise=1&grayscale=1`).
Explicit `bars`, `quantise`, `grayscale` and `resign` arguments override
`instructions`. `lolly_redact` top-level arguments cover those four controls;
`keepText`, `style` and `stampLabel` are tool inputs reached via `instructions`
query params or `lolly_transform`. `file` never comes from `instructions`.

## 2. Via local CLI

No input id in `redact` collides with `RESERVED` flags. Never pass `--export=`.

```bash
# Compact share-link bar syntax (rows separated by ~):
lolly redact --source=./contract.pdf \
  --bars='1,40,60,200,24~2,40,100,120,14' \
  --grayscale --output=./contract-redacted.pdf --verify

# JSON array or CSV spreadsheet of bars:
lolly redact --source=./scan.png --bars='[{"page":1,"x":40,"y":60,"w":200,"h":24}]' --output=./scan-redacted.png --verify
lolly redact --source=./scan.png --bars-data=./bars.csv --output=./scan-redacted.png --verify

# Keep selectable PDF text outside bars:
lolly redact --source=./contract.pdf --bars='1,40,60,200,24' --keepText=true --output=./contract-redacted.pdf --verify

# Reuse a bar-only share link across a folder of identical forms:
lolly "$SHARE_LINK" --source=./form-01.pdf --output=./clean/form-01.pdf --verify
```

CLI uses `@napi-rs/canvas` (Skia) and Lolly's page interpreter (`tier: node`),
and escalates to headless Chromium when canvas support is absent or `--svgVector`
needs browser measurement. Default output name is `<stem>-redacted.<ext>` (SVG
outputs `.png` unless `svgVector: true`).

## 3. URL-only / small-model recipe

A share link carries **bars and options only, never the file bytes**:

`/t/redact?bars=1,40,60,200,24~2,40,100,120,14&quantise=1&grayscale=1`

Share the link for repeatable templates so the person drops each local copy into
`/t/redact` and downloads the verified result.

## 4. Privacy, gotchas and verification checklist

1. **Hosted MCP uploads bytes:** hosted servers receive the file in memory for
   the call; use local CLI or a local MCP server for confidential documents.
2. **Self-verification gate fails closed:** PDF rebuilds must pass before
   `resign` runs: exact `%%EOF` count of `1`, no non-whitespace bytes after
   `%%EOF`, no `/C2PA` reference, and clean `host.pdf.analyze` findings (only
   `Pages` allowed when flattened; non-personal structure allowed with
   `keepText: true`). Raster outputs are re-scanned for metadata and bars are
   re-decoded and sampled.
3. **Out-of-bounds bars abort export:** a bar targeting a nonexistent PDF page
   or falling outside an image fails verification and writes no file.
4. **Width quantisation and rounded corners:** `quantise: true` (default)
   inflates each side by `2` units and rounds widths up to a `24` px / `18` pt
   grid. `branded` and `stamped` inflate corners outward before rounding so no
   covered corner slivers remain exposed.
5. **Stamp label check:** when `style: "stamped"`, an empty `stampLabel` uses
   the profile name or `REDACTED` (max 24 chars). In SVG vector mode, a stamp
   label repeating deleted text fails verification.
6. **Node PDF rendering note:** flattened pages in `tier: node` draw gradients
   as flat fallback colours because shading/pattern/soft-mask decoders live in
   the web shell.
7. **Digital signatures and watermarks:** re-saving invalidates existing PDF
   signatures (logged as warning). `resign: true` signs a fresh credential with
   no original ingredients. Invisible whole-image watermarks are not detected
   or removed.
8. **Verify before delivery:** confirm exit code `0`, check `--verify` output
   or MCP `barsApplied`, and visually inspect redacted pages at final zoom.
