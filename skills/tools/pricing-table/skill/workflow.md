# Pricing Table workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "pricing-table",
  "format": "png",
  "inputs": {
    "kind": "plans",
    "heading": "Simple, transparent pricing",
    "subheading": "Pay for the seats and support you need.",
    "billingNote": "Billed annually. Save 20%.",
    "highlight": 2,
    "highlightLabel": "Most popular",
    "layout": "spotlight",
    "visualStyle": "editorial",
    "ground": "tint",
    "cta": "Get started",
    "data": {
      "columns": ["Feature", "Starter", "Team", "Enterprise"],
      "rows": [
        ["Price", "$9 / month", "$29 / month", "Talk to us"],
        ["Tagline", "For solo work", "For growing teams", "For the whole org"],
        ["Button", "Start Starter", "Start Team", "Contact sales"],
        ["Link", "https://example.com/starter", "https://example.com/team", "mailto:sales@example.com"],
        ["Shared brand kit", "no", "yes", "yes"],
        ["Single sign-on", "no", "no", "yes"],
        ["Support", "Community", "Next day", "> Named contact"]
      ]
    }
  }
}
```

Supported formats: `png`, `svg`, `penpot`, `pdf`, `csv`, `json`, `jpg`, `webp`,
`avif`, `mp4`, `webm`, `gif`, `html`. JPEG export uses `jpg` (not `jpeg`).
`csv` exports the raw `data.columns` and `data.rows` (including `Price`,
`Tagline`, `Button` and `Link` rows). Motion (`none`, `fade`, `rise`) runs on
4-second video exports; still exports always show the complete sheet.

## 2. Via local CLI

```bash
lolly run pricing-table \
  --kind=plans \
  --heading="Plans" \
  --highlight=2 \
  --layout=cards \
  --visualStyle=classic \
  --data='{"columns":["Feature","Starter","Team"],"rows":[["Price","$9","$29"],["Offline","yes","yes"],["SSO","no","yes"]]}' \
  --export=pdf \
  --output=pricing.pdf
```

No input ID or `urlKey` (`t` for `data`) collides with reserved CLI flags, so
bare flags work. Pass `data` as JSON `{columns, rows}` or compact
tilde-delimited text (`Feature,Starter,Team~Price,$9,$29~SSO,no,yes`), not raw
multiline CSV.

## 3. URL-only / small-model recipe

Editable link using alias `t` for `data` (rows joined by `~`, URI-encoded
cells joined by `,`):

`/t/pricing-table?kind=plans&heading=Plans&highlight=2&layout=cards&visualStyle=editorial&t=Feature,Starter,Team~Price,%249,%2429~Shared%20kit,no,yes~SSO,no,yes`

Keep private or unpublished pricing data out of public URL query strings.

## 4. Gotchas and verification checklist

1. **Minimum column width refusal**: on canvases with aspect ratio `>= 0.85`,
   if available width divided by `(1.5 + tierCount)` falls below 120 px, the
   tool sets `refused: true`, displays an error notice on `data`, and
   `beforeExport` throws. Widen the canvas, reduce plan columns, or use a tall
   canvas (aspect `< 0.85`).
2. **Tall stacked-card mode**: when aspect `< 0.85`, plans render as stacked
   cards showing text (`Included` / `No`) instead of tick/cross SVG icons, and
   omit the button/CTA row.
3. **Named rows vs global `cta`**: `Button` / `CTA` / `Action` overrides `cta`
   per plan; blank cells in that row remove the button under that plan. To hide
   all buttons, set `cta: ""` and omit any `Button` row.
4. **Link sanitization**: `Link` / `Links` / `URL` / `Href` accepts `http`,
   `https`, `mailto`, `tel`, and relative paths (`/`, `./`, `../`, `?`, `#`).
   Bare domains auto-prefix `https://`; `javascript:`, `data:` and `file:`
   drop the href and render plain text.
5. **Input naming differences**: use `visualStyle` (not `style`) and note
   there is no `ink` input. Text contrast derives automatically from
   `background` and `ground`.
6. **Arrow prefix needs a trailing space**: `> `, `< `, `^ `, and `v ` convert
   to arrow glyphs only at the start of a cell when followed by a space.
7. **Check row 0**: confirm `kind: "plans"` puts prices in row 0, or switch to
   `kind: "comparison"` if every row represents a feature. Verify `highlight`
   picks the intended 1-based plan column (`1` = first plan).
