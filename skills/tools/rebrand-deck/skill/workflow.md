# Theme swap workflow

`rebrand-deck` is a deprecated, unlisted on-device utility (`privacy: "on-device"`,
`isolate: true`, format `pptx`) that transforms an existing `.pptx` file via
`exportFile`. For new deck renovations, prefer `lolly_rebrand` or `lolly rebrand`.

## 1. Via MCP (`lolly_transform`, or prefer `lolly_rebrand`)

Preferred replacement for renovating `.pptx`, PDF or PSD decks:

```json
{
  "stage": "plan",
  "file": {
    "base64": "<base64-pptx>",
    "name": "deck.pptx",
    "mime": "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  }
}
```

Use `lolly_transform` only when you specifically need the legacy `rebrand-deck`
behaviour (max 24 MiB decoded input over MCP; `tool.json` allows 100 MiB locally):

```json
{
  "toolId": "rebrand-deck",
  "file": {
    "base64": "<base64-pptx>",
    "name": "deck.pptx",
    "mime": "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  },
  "inputs": {
    "useTheme": true,
    "dropFonts": true,
    "colorMap": [{ "from": "#112233", "to": "#0055aa" }],
    "fontMap": [{ "from": "Calibri", "to": "Inter" }]
  }
}
```

Omit `colorMap` and `fontMap` to let `exportFile` derive suggestions from the
active design system tokens when the rows are empty.

## 2. Via local CLI

```bash
# Legacy theme swap (never pass --export= on transform tools):
lolly rebrand-deck --source=./deck.pptx --useTheme=true --dropFonts=true --output=./deck-rebranded.pptx

# Recommended replacement:
lolly rebrand plan ./deck.pptx --plan-out=plan.json
lolly rebrand compile ./deck.pptx --plan=plan.json --export=pptx
```

No input id in `rebrand-deck` collides with `RESERVED` flags. Default output
filename is `<base>-rebranded.pptx`.

## 3. URL-only / small-model recipe

URL mode **cannot** carry local `.pptx` bytes, so a link can only open the empty
picker with toggles preset:

`/t/rebrand-deck?useTheme=1&dropFonts=1`

Ask the person to drop their editable `.pptx` inside the local app (`/#/rebrand`
for Rebrand, or `/t/rebrand-deck` for legacy theme swap).

## 4. Privacy, gotchas and verification checklist

1. **Hosted MCP uploads bytes:** hosted servers hold uploaded decks in memory
   for the call and cap `lolly_rebrand` at 100 slides (local servers: 1999
   slides). Use local CLI or a local MCP server for confidential decks.
2. **ZIP magic and PDFs:** `rebrand-deck` validates ZIP magic (`PK\x03\x04`).
   PDFs fail with a flattening message; binary `.ppt` and corrupt archives are
   refused.
3. **Flat-picture slides:** slides made solely of images show a warning and
   return visually unchanged because baked-in colours are untouched.
4. **Mapping rules:** `colorMap` and `fontMap` seed once per file; identity
   rows (`from` matching `to`, case-insensitive) are dropped before rewrite.
5. **No watermark or provenance:** `exportFile` returns `<base>-rebranded.pptx`
   with no watermark and no added Content Credential.
6. **Verify before delivery:** confirm slide count, open the rebuilt `.pptx` in
   a viewer, check stretched colours flagged for review, and confirm embedded
   old fonts are gone when `dropFonts` is `true`.
