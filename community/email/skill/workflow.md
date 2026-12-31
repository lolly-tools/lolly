# Email workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "email",
  "format": "html",
  "inputs": {
    "kind": "announcement",
    "heading": "Doc Studio v1.7 is live",
    "preheader": "Generate branded PDF and Markdown docs straight from Markdown.",
    "body": "Connect your skills over MCP or run the local CLI to produce on-brand PDFs.",
    "ctaLabel": "Read the guide",
    "ctaUrl": "https://example.org/docs",
    "organisation": "Example Org",
    "senderManaged": true,
    "style": "editorial",
    "ground": "surface"
  }
}
```

Use `"format": "txt"` for the plain-text companion, `"format": "zip"` for the
full bundle, or `"format": "png"` when `kind: "mockup"`.

## 2. Via local CLI

```bash
lolly run email \
  --kind=announcement \
  --heading="Release update" \
  --preheader="What changed in this release." \
  --body="Full release notes are published in the handbook." \
  --ctaLabel="View notes" \
  --ctaUrl=https://example.org/notes \
  --export=html \
  --output=release.html
```

## 3. URL-only / small-model recipe

Editable link:

`/t/email?kind=announcement&style=editorial&heading=Release+update&ctaLabel=View+notes&ctaUrl=https%3A%2F%2Fexample.org`

Never include recipient email addresses or private body copy in public URLs.

## 4. Verification checklist

1. Read `warnings` for missing `ctaUrl`, `headerAlt`, `address`, or `unsubscribe`.
2. Verify both `html` and `txt` exports preserve every link and key fact.
3. Inspect the rendered image for mobile/narrow reading and contrast.
