# Markdown Slides workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "deck-studio",
  "format": "pptx",
  "inputs": {
    "spec": "# Q4 Platform Update\n\nDeterministic slide decks from Markdown.\n\n---\n\n## Key outcomes\n\n- Zero manual slide formatting\n- Editable native PowerPoint output\n- Active design system applied automatically",
    "size": "wide",
    "brandLogo": true,
    "pageNumbers": true,
    "footerText": "Platform Engineering"
  }
}
```

Use `"format": "pdf"` for distribution or `"format": "png"` for slide previews.

## 2. Via local CLI

```bash
lolly run deck-studio \
  --spec="$(cat slides.md)" \
  --size=wide \
  --brandLogo=true \
  --export=pptx \
  --output=deck.pptx
```

## 3. URL-only / small-model recipe

For connector-free chats, encode only short inputs in the editable link:

`/t/deck-studio?size=wide&brandLogo=true&pageNumbers=true&spec=<url-encoded-markdown>`

Do not place private text or secrets in URL query strings. Very long decks are
better sent via MCP `lolly_render` or local CLI `--spec=`.

## 4. Verification checklist

1. Call `lolly_describe_tool` (or `lolly describe deck-studio`) before unfamiliar runs.
2. Read `warnings` and check for text-fit or missing-image notices.
3. Confirm slide count and inspect rendered slides for overflow or clipped tables.
4. Share the editable `/t/deck-studio?...` link when a human will refine slides.
