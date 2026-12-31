# Scorecard workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "scorecard",
  "format": "pdf",
  "inputs": {
    "heading": "Observability vendor evaluation",
    "subheading": "RFP shortlist comparison",
    "scale": "5",
    "barStyle": "segmented",
    "overall": true,
    "style": "executive",
    "orientation": "landscape",
    "ground": "surface",
    "layout": "auto",
    "criteria": {
      "columns": ["Criterion", "Score", "Evidence"],
      "rows": [
        ["OpenTelemetry native", "4.5", "Zero proprietary agents across clusters."],
        ["Query latency", "4", "Sub-second p95 traces under load."],
        ["Cost predictability", "3.5", "Flat ingest tier; long retention extra."],
        ["Rollback test", "", "Scheduled for next sprint."]
      ]
    }
  }
}
```

Supported formats: `png`, `svg`, `pdf`, `jpeg`, `webp`, `mp4`, `webm`, `gif`,
`html`. JPEG export uses `jpeg` (not `jpg`). Motion (`none`, `fade`, `rise`)
plays on 4-second video exports; still exports always show the finished piece.

## 2. Via local CLI

```bash
lolly run scorecard \
  --heading="Release 3.0 readiness" \
  --subheading="Go / no-go review" \
  --scale=100 \
  --barStyle=pill \
  --style=signal \
  --ground=lead \
  --criteria='{"columns":["Criterion","Score","Evidence"],"rows":[["Tests","96%","All checks green."],["Security","72%","One medium advisory pending."],["Training","","Walkthrough pending."]]}' \
  --export=pdf \
  --output=scorecard.pdf
```

No input ID or `urlKey` (`t` for `criteria`) collides with reserved CLI flags,
so bare flags work. Pass `criteria` as JSON `{columns, rows}` or compact
tilde-delimited text (`Criterion,Score,Evidence~Tests,96%25,All%20green`), not
raw multiline CSV.

## 3. URL-only / small-model recipe

Editable link using alias `t` for `criteria` (rows joined by `~`, URI-encoded
cells joined by `,`):

`/t/scorecard?heading=Vendor+check&scale=5&barStyle=segmented&style=executive&ground=surface&t=Criterion,Score,Evidence~Latency,4,Sub-second%20traces~SSO,5,Built%20in`

Encode literal `%` as `%25`, `,` as `%2C`, and `~` as `%7E` inside cell text.
Keep confidential deal qualification notes out of public URL query strings.

## 4. Gotchas and verification checklist

1. **Silent 16-row cap**: `hooks.js` slices filtered non-empty rows to the
   first 16 entries (`.slice(0, 16)`) with no warning. Split larger rubrics
   across two scorecards or group related criteria.
2. **Score parsing and clamping**: decimal commas (`0,8`) normalize to dots.
   Fractions (`4/5`) and percents (`80%`) override `scale`, while plain numbers
   divide by `scale`. Values clamp to `[0, 1]` before bar width, verdict,
   display text, and overall averaging.
3. **Display formatting and verdicts**: `scale: "1"` and `"100"` format scores
   as rounded percentages (`80%`); `scale: "5"` and `"10"` format as `n/scale`
   rounded to 1 decimal (`4.5/5`). Verdict labels are fixed: below `0.4` =
   `Risk`, `0.4` to `< 0.7` = `Mixed`, `>= 0.7` = `Strong`, empty or
   non-numeric = `Open` (`Not yet`).
4. **Unweighted mean over scored rows only**: unscored items do not drag down
   the overall score; check `X of Y scored` in the header. Setting
   `overall: false` (or leaving every row blank) hides the overall block.
5. **Markdown in evidence**: the `evidence` column runs through the template
   `markdown` helper, so avoid stray `*` or `_` characters unless formatting is
   intended.
6. **Check `orientation` and `layout`**: confirm `columns`, `list`, or `tiles`
   leaves evidence readable without clipping, especially on `portrait` or
   `wide` canvases.
