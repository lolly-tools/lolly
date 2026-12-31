---
name: lolly-qr-code
description: Generate scannable QR codes, Micro QR, Data Matrix, Aztec, PDF417 and retail/logistics barcodes as vector SVG, PDF, EPS or PNG using QR Code (qr-code).
---

# QR Code (qr-code)

Use `qr-code` instead of ever hand-generating QR modules, finder eyes, or
barcode rectangles in LLM output tokens. This tool renders browser-free SVG
across every transport (MCP, CLI, `/t/` editable link, and `/tool/qr-code.svg`).

Read [the QR code workflow](skill/workflow.md) for payload types, colliding
CLI flags, scannability rules and worked examples. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- On the CLI, **always pass `--input.text=`** for plain-text QR payloads (bare
  `--text=` collides with a reserved CLI flag).
- Pick `payload` (alias `p`): `url`, `text`, `vcard`, `wifi`, `event`, `geo`,
  or barcode formats (`ean13`, `gs1`, etc.).
- Keep strong dark-on-light contrast and adequate `quiet` / `padding` margin;
  raise `ecl` (`M`, `Q`, or `H`) whenever placing a `logo` in the centre.
- Never put Wi-Fi passwords, secrets, or personal data in public hot-link
  `/tool/qr-code.svg?...` URLs (query strings hit host logs); use local CLI or
  on-device `/t/` links instead.
- Check `inputNotices` and `warnings` for scannability or density notices before
  delivering any code.
