# Chart workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "chart",
  "format": "svg",
  "inputs": {
    "data": "Quarter,Revenue\nQ1,120\nQ2,148\nQ3,172\nQ4,205",
    "renderMode": "vector",
    "chartType": "bar",
    "heading": "Quarterly revenue ($k)",
    "subheading": "FY2026 actuals",
    "showValues": true,
    "yZero": true
  }
}
```

Use `"format": "pdf"` or `"format": "png"` for slide/report embeds; note that
HTML-layout rendering requires a server with Chromium or the local CLI.

## 2. Via local CLI

```bash
lolly run chart \
  --data="$(cat metrics.csv)" \
  --chartType=line \
  --heading="Latency (ms)" \
  --export=svg \
  --output=latency.svg
```

Use `--input.width=` and `--input.height=` only if overriding internal chart
inputs; use bare `--width=` and `--height=` to size the exported image.

## 3. URL-only / small-model recipe

Compact aliases keep URLs short:

`/t/chart?rm=vector&ct=bar&t=Quarterly+revenue&sv=true&yz=true&d=Quarter,Revenue%0AQ1,120%0AQ2,148`

Check `reference/inputs.json` before using aliases (`d`, `rm`, `ct`, `pf`,
`sct`, `t`, `st`, `sty`, `goal`, `so`, `yz`, `sv`, `lg`). Never put private
datasets into public URL query strings.

## 4. Verification checklist

1. Confirm header parsing (`hasHeader`, `delimiter`) and numeric formatting (`numberFormat`).
2. Inspect labels (`labelLayout`, `labelReserve`) and legend position for overlap or clipping.
3. Verify `yZero` for bars and cite units in `heading` or `yTitle`.
4. Read `warnings` and explain any unmapped columns or contrast notices.
