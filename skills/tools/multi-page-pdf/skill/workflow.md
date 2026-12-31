# Booklet workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "multi-page-pdf",
  "format": "pdf",
  "inputs": {
    "brandLogo": true,
    "pageSize": "a4",
    "theme": "editorial",
    "coverTitle": "Partner Field Guide",
    "coverSubtitle": "Deployment overview and reference",
    "backCompany": "Example Org",
    "backWebsite": "https://example.org"
  }
}
```

Use `lolly_describe_tool` to inspect the exact `content` block schema before
generating structured blocks programmatically.

## 2. Via local CLI

```bash
lolly run multi-page-pdf \
  --input.theme=editorial \
  --pageSize=a4 \
  --brandLogo=true \
  --coverTitle="Partner Field Guide" \
  --export=pdf \
  --output=booklet.pdf
```

Notice `--input.theme=` (bare `--theme=` selects a colourway). Use
`--input.width=` and `--input.height=` if overriding page pixel dimensions.

## 3. URL-only / small-model recipe

Editable link for cover metadata:

`/t/multi-page-pdf?pageSize=a4&theme=editorial&brandLogo=true&coverTitle=Partner+Field+Guide`

For rich Markdown bodies, prefer `doc-studio` (`--markdown=`).

## 4. Verification checklist

1. Read `warnings` and check logo/contrast notices on dark covers or back pages.
2. Inspect page 1 (cover), an interior two-column page, and the back page.
3. Confirm contact details on the back page match the requested org.
