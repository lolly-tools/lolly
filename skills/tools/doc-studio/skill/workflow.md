# Doc Studio workflow

Use this workflow when one skill needs to produce branded Markdown and PDF
documentation from its own findings or execution log.

## 1. Choose a transport

- **Hosted workspace MCP (recommended for teams and skills):** connect to your
  workspace endpoint (`POST /api/v1/mcp` with a service token `lwt_...`, or an
  invited member session at `/api/workspace/mcp`). Read `lolly://skill`,
  `lolly://tool/doc-studio/skill` and `lolly://design-system/skills` first so
  you use the mounted design system's exact rules.
- **Public MCP (Lolly Demo design system, no account):**
  `https://lolly.tools/api/mcp`.
- **Local CLI (your own brand pack on disk, no network):** `lolly run doc-studio`
  with the flags below.

Always call `lolly_describe_tool` (or `lolly describe doc-studio`) first so you
confirm the mounted tool version and available output formats.

## 2. Render via MCP (`lolly_render`)

Generate a PDF:

```json
{
  "toolId": "doc-studio",
  "format": "pdf",
  "inputs": {
    "markdown": "# Set up the OCI registry\n\n## Setting up the OCI registry\n\nNeeded somewhere to push the built image before downstream steps can consume the artifact.\n\n```bash\nhelm status zot -n oci-registry\n```\n",
    "theme": "technical",
    "font": "SUSE Mono",
    "pageSize": "a4",
    "brandLogo": true,
    "docDate": "2026-12-30"
  }
}
```

Call `lolly_render` a second time with `"format": "md"` and the same `inputs`
to emit normalised Markdown from the same parsed document tree. Use
`"format": "docx"` or `"format": "html"` when downstream tooling expects Word
or standalone HTML.

## 3. Render via local CLI

```bash
lolly run doc-studio \
  --markdown="$(cat 05-setup-oci-registry.md)" \
  --input.theme=technical \
  --font="SUSE Mono" \
  --pageSize=a4 \
  --brandLogo=true \
  --docDate=2026-12-30 \
  --export=pdf \
  --output=05-setup-oci-registry.pdf

lolly run doc-studio \
  --markdown="$(cat 05-setup-oci-registry.md)" \
  --export=md \
  --output=05-setup-oci-registry.clean.md
```

Use `--input.theme=` on the CLI because bare `--theme=` selects a design-system
colourway (for example `--theme=dark`).

## 4. Theme and typography options

| Theme | Best for |
| --- | --- |
| `technical` | Runbooks, setup logs, specs, architecture notes (accent top bar, monospace headings, bordered code blocks, wrapping long lines) |
| `sanctuary` | Executive reports and long-form studies with generous margins |
| `editorial` | Feature notes and articles (works well with `columns: "2"`) |
| `swiss` | Grid specifications and structured reference documents |
| `system` | Follows the active design system's colourway and `ground` treatment |
| `light` / `dark` | Clean light or dark paper |

Font values resolve dynamically against the active design system's `--font-brand`
and `--font-mono` variables (`"SUSE"` picks the brand sans face, `"SUSE Mono"`
picks the brand mono face under any brand pack).

## 5. Markdown coverage and safety

- Supported blocks: ATX headings (`#` to `######`, mapped onto levels 1 to 4),
  paragraphs, fenced code blocks (`` ``` `` or `~~~`), pipe tables,
  blockquotes, nested bullet and ordered lists, horizontal rules and standalone
  images.
- Supported inline marks: inline code, bold, italic, strikethrough, explicit
  double-space line breaks, backslash escapes and links.
- Unsafe link schemes (`javascript:`, `vbscript:`, `file:`) are stripped to
  plain text; unsafe image URLs are dropped.
- Snake-case identifiers such as `oci_registry_url` stay literal and are not
  turned into italics.
- Setting `markdown` leaves `content` untouched; when `markdown` is empty, Doc
  Studio renders the ProseMirror JSON in `content` as before.

## 6. Verification checklist

1. Read `warnings` and `inputNotices` from the tool response. If `brandLogo`
   reports a missing logo warning, either pick a matching colourway or set
   `brandLogo: false`.
2. Confirm the PDF page count and inspect page 1 and the final page for
   clipping, readable contrast, logo proportions and wrapped code blocks.
3. Confirm the running footer title matches `docTitle` (or the first H1 when
   inferred) and page numbers appear when `pageNumbers` is `true`.
4. Return the editable link from `lolly_render` or `lolly_build_url` if a human
   will continue editing on the canvas.
