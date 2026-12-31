---
name: lolly-prompt-card
description: Typeset dense text or long LLM prompts into one compact, on-device image with auto-fitted columns and token-cost estimates using Prompt Card (prompt-card).
---

# Prompt Card (prompt-card)

Use `prompt-card` to pack a long prompt, checklist, or structured brief into a
single legible image for multimodal vision models or OCR. Everything runs
on-device (`privacy: "on-device"`) with zero network calls and no experimental
watermark.

Read [the prompt-card workflow](skill/workflow.md) for colliding CLI flags,
browser vs DOM-less column fitting, token-cost math, and overflow limits. Read
[the actual input definitions](reference/inputs.json) for all choices and
defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Dense prompt or structured text packed into one image for vision/OCR | `prompt-card` |
| Syntax-highlighted code inside window chrome, callouts, or typing video | `snippet` |
| Live offline execution of HTML, CSS, JS, JSX, TS, or TSX | `sandbox` |
| Polished multi-section one-page memo for human readers | `brief` |

## Key rules

- **Always set `text` explicitly.** Leaving `text` empty or omitted renders
  the default sample release-notes editor prompt.
- On the CLI, **prefix `--input.width=` and `--input.height=`** when setting
  the tool's `width`/`height` inputs (bare `--width=` / `--height=` collide
  with reserved export dimensions). Keep both pairs aligned.
- Pick `cardStyle`: `clean`, `paper`, `terminal`, `editorial` (follow active
  design-system tokens), or `high-contrast` (fixed `#000000` on `#ffffff` for
  OCR and vision legibility).
- `columns: "auto"` refines across 1-4 columns only in a real browser layout;
  DOM-less SVG renders keep `1` column and an arithmetic size estimate.
- Font size clamps between **`6 px` and `44 px`** (export pixels). Excess text
  clips rather than shrinking below `6 px`; verify nothing spills off-page.
- `keepLines: true` preserves line breaks (`pre-wrap`); set `false` to reflow
  prose and fit more words.
