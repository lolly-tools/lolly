# Write workflow

`write` stores document text in `body`, optional JSON metadata in `source`, syntax
mode in `language` (default `"plain"`) and editor mode in `workspaceMode`
(default `"text"`). Declared `render.formats`: `["html"]` with
`render.export: false` and `render.urlSync: false`.

## 1. Via MCP (`lolly_render`)

`write` is an interactive editor rather than a canvas image renderer. Call
`lolly_render` with `"format": "html"` only when you need the minimal workspace
HTML wrapper:

```json
{
  "toolId": "write",
  "format": "html",
  "inputs": {
    "body": "# Release notes\n\nAll checks passed.\n",
    "language": "markdown",
    "source": "{\"name\":\"release-notes.md\"}",
    "workspaceMode": "text"
  }
}
```

Use `doc-studio` or `brief` when an agent needs rendered PDF, PNG, SVG, DOCX or
ODT deliverables from Markdown.

## 2. Via local CLI

No input ids collide with `RESERVED`. Pass values directly on the CLI:

```bash
lolly run write \
  --body="$(cat notes.md)" \
  --language=markdown \
  --source='{"name":"notes.md"}' \
  --export=html \
  --output=./write.html
```

To download raw `.txt` or `.md` bytes in shells that invoke `exportFile`, set
`language` to `"markdown"` for `text/markdown;charset=utf-8` (default filename
`Untitled.md`) or `"plain"` for `text/plain;charset=utf-8` (default
`Untitled.txt`). `source.name` overrides the default filename.

## 3. URL-only / small-model recipe

`render.urlSync` is `false`, so `write` does not serialize `body` or `source`
into shareable URL query strings:

- Launch empty workspace: `/t/write`

Open existing `.txt`, `.md` or `.markdown` files through `openWith` in the app
rather than putting document text into URLs.

## 4. Gotchas and verification checklist

1. **On-device utility, not a renderer:** `render.export` is `false`; requesting
   PNG, SVG or PDF from `write` is unsupported. Route finished document layouts
   to `doc-studio` (multi-page) or `brief` (one-page).
2. **File and check caps:** UTF-8 files are capped at **4 MiB**. Local Writing
   check scans the first **50,000 characters** and returns up to **100
   suggestions** while skipping Markdown code and link destinations. The full
   document remains editable and saves normally.
3. **Filename fallback:** `source` must be valid JSON to supply `source.name`;
   malformed JSON silently falls back to `Untitled.md` or `Untitled.txt`.
4. **MIME switch:** `exportFile` switches to Markdown MIME strictly when
   `language === "markdown"` (not `"md"`).
5. **Verify before delivery:** confirm `language` is `"markdown"` or `"plain"`,
   file size stays under 4 MiB, and `doc-studio`/`brief` was chosen if a
   branded deliverable was requested.
