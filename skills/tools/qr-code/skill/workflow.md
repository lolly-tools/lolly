# QR Code workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "qr-code",
  "format": "svg",
  "inputs": {
    "payload": "url",
    "url": "https://example.org/docs",
    "ecl": "M",
    "moduleShape": "rounded",
    "frame": "label",
    "frameText": "Scan for docs"
  }
}
```

Use `"format": "pdf"` or `"format": "eps"` for print packs, or `"format": "png"`
when raster is required.

## 2. Via local CLI

```bash
lolly run qr-code --url=https://example.org --export=svg --output=qr.svg
lolly run qr-code --payload=text --input.text="Check-in #42" --export=svg --output=text-qr.svg
```

Always use `--input.text=` (never bare `--text=`).

## 3. URL-only / small-model recipe

`qr-code` is browser-free SVG-native, so public non-sensitive codes can use
either link:

- Editable: `/t/qr-code?p=url&url=https%3A%2F%2Fexample.org&ecl=M`
- Direct SVG: `/tool/qr-code.svg?p=url&url=https%3A%2F%2Fexample.org&ecl=M`

Never send Wi-Fi keys, contact details, or secrets in `/tool/qr-code.svg` URLs.

## 4. Verification checklist

1. Read `inputNotices` and `warnings` (contrast, quiet zone, logo coverage).
2. Keep `ecl: "H"` when embedding a centred `logo`.
3. Ask the person to scan a printed or final-size code before bulk printing.
