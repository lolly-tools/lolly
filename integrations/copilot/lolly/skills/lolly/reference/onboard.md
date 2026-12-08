# Onboard an existing brand into a design system

Use this reference when a person gives you a brand standards PDF, a set of marks,
colour sheets, or a token file and asks for a working Lolly design system or brand
pack. Every piece you make during onboarding is labelled as a sample unless the
person acts for the organisation.

## 1. Record sources and respect boundaries

Record every source before reading values from the file:

- Keep the file path or public address, the date retrieved, and the SHA-256 hash
  of every input file.
- If a public site refuses automated clients (HTTP 403, bot challenge, or sign-in
  wall), stop immediately and ask the person to supply the files directly.
- Never remove a PDF password or file restriction. If a PDF is protected or
  encrypted, stop and ask the publisher for an open copy.
- Never call a mark cleared, never record a licence its owner did not state, and
  never invent usage rights.

## 2. Extract and clean marks

Prefer the organisation's own SVG files first. When a mark only exists inside a
brand standards PDF, inspect and lift vectors with `lolly unpack`:

```sh
lolly unpack standards.pdf --out=./unpacked
```

Check every lifted SVG before adding the mark to a system or pack:

1. Remove stray caption text, page numbers, and full-page background rectangles.
2. Check for embedded raster pictures inside the SVG and report them instead of
   treating them as clean vector artwork.
3. Compare fill colours against the written colour table from the standards text.
   PDF colour conversion can shift hex values.
4. Keep separate marks for light and dark grounds when the standards provide both.

## 3. Read colours from written text, never from fills

- Take hex, RGB, CMYK, and Pantone spot values from the standards document's own
  written tables, not by sampling fills from a lifted mark.
- Store print values beside the screen value (`cmyk` and `spot` on the colour
  token), rather than hiding a Pantone code in `$description`.
- Record colour roles in the organisation's own words and map them to the seven
  semantic slots (`primary`, `on-primary`, `secondary`, `surface`, `text`,
  `muted`, `edge`).
- Check foreground-on-background contrast pairs against the standards' own pairing
  table and report any pair the standards omit.

## 4. Typefaces and licences

- Record the exact family names from the standards document. Write a fallback
  stack as a `fontFamily` array (`["Brand Sans", "Inter", "sans-serif"]`).
- Check the licence before copying or packaging any font file. If the owner's
  licence is missing or forbids redistribution, record the family name in tokens
  and report the missing font file rather than bundling an unlicensed file.
- Verify rendered glyphs in an actual export; a CSS family name alone does not
  prove the font resolved.

## 5. Token skeleton

Write a minimal, valid token file with light and dark modes, semantic roles,
brand marks, and optional `communications` and `brandSystem` rules under
`$extensions["com.suse.lolly"]`:

```json
{
  "$extensions": {
    "com.suse.lolly": {
      "name": "Harbour Shire Water",
      "communications": [
        { "id": "community-campaign", "label": "Community campaign" },
        { "id": "service-notice", "label": "Service notice" }
      ]
    }
  },
  "color": {
    "semantic": {
      "primary": { "$type": "color", "$value": "#0b5d7a" },
      "on-primary": { "$type": "color", "$value": "#ffffff" },
      "secondary": { "$type": "color", "$value": "#2f8f83" },
      "surface": { "$type": "color", "$value": "#ffffff" },
      "text": { "$type": "color", "$value": "#12263a" },
      "muted": { "$type": "color", "$value": "#526577" },
      "edge": { "$type": "color", "$value": "#d5dde5" }
    }
  },
  "fontFamily": {
    "heading": { "$type": "fontFamily", "$value": ["Plus Jakarta Sans", "sans-serif"] },
    "body": { "$type": "fontFamily", "$value": ["Inter", "sans-serif"] }
  }
}
```

## 6. Import, inspect, and compare counts

Import the token file and marks, then read the design context back to verify that
every colour, font, mark, communication kind, and rule survived unchanged:

```sh
lolly system import tokens.json
lolly system add ./marks/*.svg
lolly system status
lolly system context --json
lolly system inspect
```

Compare the counts in `lolly system context --json` against your source inventory:
colours, font families, marks, colourways, communication kinds, and house rules.
Fix any unreadable record reported by `lolly system inspect` before rendering.

## 7. Render three shapes and inspect every output

Verify the system across landscape, square, and portrait compositions using public
tools (`design`, `quote-card`, `logo-wall`) and check every result:

```sh
lolly describe design
lolly run quote-card --width=1200 --height=630 --output=./check-landscape.png
lolly run quote-card --width=1080 --height=1080 --output=./check-square.png
lolly run quote-card --width=1080 --height=1920 --output=./check-portrait.png
lolly check ./sample.json
```

When a tool input shares a name with a CLI flag (such as `text`), pass the value
with `--input.<id>=<value>`. Look at all three rendered images in both light and
dark themes when declared, checking mark contrast, typography fallback, and
margins.

## 8. Hand-over report

Close every onboarding run with a plain summary covering:

1. **Sources used:** file paths or URLs, dates, and SHA-256 digests.
2. **Sample status:** state clearly that generated pieces are samples unless the
   person acts for the organisation.
3. **Inferred or substituted values:** every fallback font, derived colour slot,
   or assumed rule.
4. **Gaps and held-back items:** protected PDFs, refused websites, missing font
   licences, unreadable rules, or kinds marked `made: false`.
5. **Checks run:** commands executed, counts compared, and visual checks across
   landscape, square, and portrait renders.
