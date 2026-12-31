# Snippet workflow

## 1. Via MCP (`lolly_render`)

Still code image:

```json
{
  "toolId": "snippet",
  "format": "png",
  "inputs": {
    "code": "const greet = (name) => {\n  console.log(`Hello, ${name}!`); // greeting\n  return name;\n};",
    "language": "javascript",
    "fileName": "greet.js",
    "theme": "design-system",
    "windowStyle": "nuremberg",
    "lineNumbers": true,
    "calloutMode": "all",
    "scene": "still"
  }
}
```

Animated typing video or offline player (`mp4`, `webm`, `gif`, `webp-anim`,
`html`):

```json
{
  "toolId": "snippet",
  "format": "mp4",
  "inputs": {
    "code": "Hello, World!",
    "language": "plain",
    "fileName": "demo.txt",
    "scene": "replace",
    "selectText": "World",
    "replacementText": "Lolly",
    "typingSeconds": 1.5,
    "readSeconds": 2,
    "ending": "close",
    "typingStyle": "natural"
  }
}
```

Declared formats (`1200x800` canvas): `png`, `svg`, `penpot`, `jpg`, `webp`,
`pdf`, `mp4`, `webm`, `gif`, `webp-anim`, `html`.

## 2. Via local CLI

```bash
lolly run snippet \
  --code="$(cat app.ts)" \
  --language=typescript \
  --input.fileName="app.ts" \
  --theme=github-dark \
  --windowStyle=cupertino \
  --export=png \
  --output=snippet.png
```

Always pass `--input.fileName=` (not bare `--fileName=`, which collides
case-insensitively with reserved `filename`).

For motion exports (`mp4`, `webm`, `gif`, `webp-anim`), use a browser-tier CLI
environment; `html` exports a standalone offline player with Play, seek bar,
replay, fullscreen, and no sound controls.

## 3. URL-only / small-model recipe

Use alias `name` for `fileName`:

`/t/snippet?language=bash&name=setup.sh&theme=nord&windowStyle=nuremberg&code=echo+%22hello%22`

`theme` accepts `design-system` (default), `github-dark`, `nord`, plus the two
fixed dark/light design-system theme variants listed in `reference/inputs.json`.
Never place credentials, tokens, or proprietary code inside URL query strings.

## 4. Gotchas and verification checklist

1. **Colliding flag**: `fileName` collides case-insensitively with reserved
   `filename`. Use `--input.fileName=` on CLI and `name` in URLs.
2. **Still vs animated scenes**: `blinkCursor` applies only to still scenes;
   `calloutMode` (`all`, `tags`, `custom`) applies only to still scenes, as
   animated scenes force comments inline. `posterAt: -1` picks the finished
   text before closing; set `0`-`120` s to capture an exact still frame.
3. **Custom step limits**: `scene: "custom"` runs up to 24 `steps` (`open`,
   `click`, `type`, `wait`, `select`, `replace`, `complete`, `close`), each
   clamped to `0`-`30` s. Empty `type` text inserts `code`. `select` finds the
   first exact whole-character match; `replace` without an active selection
   adds a warning and refuses motion export.
4. **Long lines and tabs**: tabs expand to 2-space stops before rendering.
   Default `textOverflow: "fit"` shrinks text to fit all lines; choose
   `"scroll"` (with `wrapText: false`) for long passages, or enable `wrapText`
   for stills.
5. **Motion duration**: `typingSeconds` accepts `0.2`-`30` s and `readSeconds`
   accepts `0`-`30` s. The default manifest video window is `10.3` s; each
   scene reports its own natural duration unless overridden in export options.
6. **3D pose and vector export**: `windowRotate` (`-15` to `15`), `windowTiltX`
   (`-25` to `25`), and `windowTiltY` (`-25` to `25`) can cause tilted content
   to embed as raster inside vector formats (SVG/PDF).
7. **Uploads**: `titleIcon` local uploads do not travel inside plain share
   links.
8. **Verify visually**: inspect code contrast, callout clipping, line-number
   alignment, exact `selectText`/`replacementText` matches, and final frame
   chosen by `posterAt`.
