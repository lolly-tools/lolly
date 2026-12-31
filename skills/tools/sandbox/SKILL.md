---
name: lolly-sandbox
description: Run and export HTML, CSS, JavaScript, JSX, TypeScript, or TSX inside a private, offline, opaque-origin iframe playground using Sandbox (sandbox).
---

# Sandbox (sandbox)

Use `sandbox` to execute arbitrary web snippets or React/TypeScript components
live in an isolated offline iframe, inspect console output, or snapshot the
rendered view to an image or PDF. React, ReactDOM, and Babel Standalone are
vendored inside the tool so components run with zero network access.

Read [the sandbox workflow](skill/workflow.md) for iframe isolation, offline
transpilation limits, blocked external resources, and browser-tier export
requirements. Read [the actual input definitions](reference/inputs.json) for
all choices and defaults.

## When to use vs siblings

| Need | Tool to choose |
| --- | --- |
| Execute HTML/CSS/JS/JSX/TS/TSX live and export the rendered result | `sandbox` |
| Syntax-highlighted code picture, callouts, or animated typing video | `snippet` |
| Dense text/prompt packed into one image for vision models or OCR | `prompt-card` |
| Shareable one-link landing page or redirect forwarder | `jump` |

## Key rules

- Code executes inside an iframe with `sandbox="allow-scripts allow-modals
  allow-popups allow-forms allow-pointer-lock allow-downloads
  allow-presentation"` (no `allow-same-origin`), isolating the pen on an
  opaque throwaway origin.
- **External resources are blocked by default** (`<link>`, `<script src>`,
  `@import`, CSS `url(https://...)`, remote media). In interactive web use,
  the user must click **Fetch & inline** or trust the host.
- Set `mode` to `none` (Plain JS), `jsx` (React), `ts` (TypeScript), or `tsx`
  (React + TS). Arbitrary third-party npm `import` statements are stripped and
  will not load; `App` or `Main` auto-mounts into `#root`.
- `sandbox` has `sidebar: false` and `singleInstance: true`; all editor panes
  (`html`, `css`, `js`, `head`) live on the canvas.
- **Export requires a real browser tier** (web shell / Tier-B): DOM-less CLI
  cannot execute the iframe or populate the sanitized `.rwc-shot` mirror.
- Avoid putting secrets or private data in share URLs; URL sync also drops
  scalar inputs longer than 150 characters.
