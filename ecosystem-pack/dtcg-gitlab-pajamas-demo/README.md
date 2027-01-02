# GitLab Pajamas W3C DTCG 2025.10 Demo on Lolly

A runnable showcase prepared for [W3C DTCG Discussion #312](https://github.com/design-tokens/community-group/discussions/312) demonstrating real published W3C Design Tokens (`$value` / `$type`, including `colorSpace: "srgb"`, `components`, `alpha`, and `hex`) flowing directly from `@gitlab/ui` into [Lolly](https://github.com/lolly-tools/lolly) to produce editable decks, data charts, and print PDFs with deterministic checks.

## What it does

1. **Extracts published tokens (`scripts/extract-tokens.mjs`)** from `@gitlab/ui@147.1.1`:
   - `node_modules/@gitlab/ui/src/tokens/constant/color.brand.tokens.json`
   - `node_modules/@gitlab/ui/src/tokens/constant/color.data.tokens.json`
   - `node_modules/@gitlab/ui/src/tokens/constant/font.tokens.json`
   - `node_modules/@gitlab/ui/src/tokens/build/json/tokens.json`
   - `node_modules/@gitlab/ui/src/tokens/build/json/tokens.dark.json`
   Writes `output/gitlab-pajamas-dtcg-2025.10.json` (38 curated semantic and constant DTCG tokens drawn from 1,120 source tokens) and `output/token-summary.json`.

2. **Imports and renders via Lolly CLI (`scripts/render-demo.mjs`)** using an isolated `LOLLY_STATE_DIR`:
   - Imports the extracted DTCG file with `lolly system import ... --map=suggested`
   - Renders `output/gitlab-pajamas-deck.pptx` (4-slide editable PowerPoint via `deck-studio`)
   - Renders `output/gitlab-pajamas-chart.svg` and `output/gitlab-pajamas-chart.png` (data chart via `chart`)
   - Renders `output/gitlab-pajamas-brief.pdf` (A4 print PDF via `multi-page-pdf`)

3. **Runs deterministic verification (`output/verification.json`)**:
   - Runs `lolly check <artifact> --file=output/gitlab-pajamas-dtcg-2025.10.json --browser=off --json` on every generated file.
   - Evaluates WCAG 2.1 contrast (`design.text.contrast-low`) across 12 light and dark Pajamas semantic token pairs.

## Running the demo

Use the Node version in the root `.nvmrc` and install Chrome. From the Lolly repository root, run

```bash
pnpm install --frozen-lockfile
LOLLY_PROFILE=lolly-start pnpm run build:web
cd ecosystem-pack/dtcg-gitlab-pajamas-demo
npm ci --ignore-scripts
npm run demo
```

The demo defaults to the enclosing checkout, the `lolly-start` profile and the `chrome` channel. Override these with `LOLLY_ROOT`, `LOLLY_PROFILE` and `LOLLY_BROWSER_CHANNEL`. The chart and PDF exports allow a fallback font when the selected catalog lacks Inter.

`package.json` overrides `echarts` to `^6.1.0` to drop the moderate XSS advisory from the lockfile. `vue 2.7.16` remains as a peer of `@gitlab/ui@147.1.1` because Vue 2 has no newer release; the demo scripts only read static token JSON files and never execute Vue or ECharts.

## Reading the results

The demo writes the four exports and `output/verification.json` locally. Each artifact records the exit code of `lolly check`. A successful render can still need review. The deck and booklet can trigger wording warnings, and reading the PNG text requires OCR. The SVG uses features outside the passive SVG subset, so verification reports a failure for that file. The separate contrast check compares 12 token pairs.

## License

MPL-2.0. The demo reads GitLab Pajamas tokens from the MIT-licensed `@gitlab/ui` package.
