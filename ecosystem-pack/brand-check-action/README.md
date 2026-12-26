# Lolly Brand Check Action

A composite GitHub Action that runs deterministic house rules and WCAG 2.1 contrast checks (`design.text.contrast-low`) against `.lolly`, `.svg`, `.pptx`, and W3C DTCG token JSON files in pull requests.

## Features

- Emits GitHub Actions `::error`, `::warning`, and `::notice` annotations directly on PR diffs.
- Appends a Markdown findings table to `$GITHUB_STEP_SUMMARY`.
- Runs standalone with zero external npm dependencies for SVG and DTCG token JSON checks.
- Delegates `.lolly`, `.pptx`, and `.svg` files to `lolly check --file=<tokens> --browser=off --json` whenever `LOLLY_ROOT` is provided.

## Usage

This example assumes the action lives in the checkout at `ecosystem-pack/brand-check-action`. Choose the paths that hold your artwork and tokens. The nested workflow is a sample and does not run automatically.

```yaml
name: Brand Check

on:
  pull_request:
    paths:
      - "**/*.lolly"
      - "**/*.svg"
      - "**/*.pptx"
      - "**/*tokens*.json"

jobs:
  brand-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7

      - uses: ./ecosystem-pack/brand-check-action
        with:
          tokens: design/tokens.json
          paths: assets/ design/
          strict: "false"
```

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `tokens` | No | `""` | Path to a W3C DTCG token JSON document. |
| `paths` | No | `.` | Space-separated files or directories to scan. |
| `strict` | No | `false` | Promote warnings (`brand.color.off-palette`, etc.) to errors. |
| `lolly-root` | No | `""` | Optional path to a Lolly checkout for full `lolly check --json` checks on `.lolly` and `.pptx`. |
| `node-version` | No | `26` | Node.js runtime version. |

## Outputs

| Output | Description |
| --- | --- |
| `findings` | Total number of findings across all checked files. |
| `errors` | Total number of error findings (including warnings when `strict: true`). |

## Local Verification

```bash
# Passing fixture (exit 0)
node scripts/check-brand.mjs --tokens=fixtures/tokens.json --strict fixtures/passing.svg

# Failing SVG fixture (exit 1: design.text.contrast-low + brand.color.off-palette)
node scripts/check-brand.mjs --tokens=fixtures/tokens.json fixtures/failing.svg

# Failing DTCG token fixture (exit 1: design.text.contrast-low)
node scripts/check-brand.mjs fixtures/failing-tokens.json
```

## License

MPL-2.0
