# Brief workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "brief",
  "format": "pdf",
  "inputs": {
    "body": "# Release Readiness · 2026-12-31\n\n## Status\n\nAll gates green for rollout.\n\n- **API:** Verified latency under target.\n- **Docs:** Skill guides published.\n- **Owner:** Platform team",
    "style": "technical",
    "layout": "columns",
    "orientation": "portrait",
    "ground": "surface",
    "density": "comfortable"
  }
}
```

## 2. Via local CLI

```bash
lolly run brief \
  --body="$(cat brief.md)" \
  --style=executive \
  --orientation=portrait \
  --export=pdf \
  --output=brief.pdf
```

## 3. URL-only / small-model recipe

Editable on-device link:

`/t/brief?style=executive&layout=columns&orientation=portrait&body=<url-encoded-markdown>`

Because `brief` renders HTML/CSS layout, use `/t/brief?...`, CLI, or MCP for
PDF/PNG exports rather than `/tool/brief.svg`. Keep private notes out of URLs.

## 4. Verification checklist

1. Read `warnings` and any contrast notice on `ground` or `accent`.
2. Inspect the single page for crowded columns or truncated bullets.
3. Move overflow content to `doc-studio` when a second page is genuinely needed.
