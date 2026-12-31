# Agents make tools

An agent that can run the Lolly command line, or call a Lolly MCP server, can write a tool, check it and pack it as one `.lolly` file. The person opens that file in Lolly, reads the trust prompt and then changes the fields themselves: a new name, a new colour, the next hundred copies. No model runs for any of those changes.

This page is written for the agent doing the work. [Build a tool](/info/authoring-tools.html) is the same subject for a person, with more detail on each part.

::: note The agent writes the files
Lolly has no command or MCP tool that turns a request into a tool. The agent writes the files below, and the check lists what to fix.
:::

<!--i:eti-refresh-->
## The loop

::: steps
- <!--i:eti-file-plus--> **Write** a folder named for the tool's id, with `tool.json` and `template.html`.
- <!--i:eti-search--> **Check** it with `lolly tool check <folder> --json` and read the findings.
- <!--i:eti-hammer--> **Fix** each finding at the file and line given, then check again until `ok` is `true`.
- <!--i:eti-package--> **Pack** it with `lolly tool pack <folder>` and hand the `.lolly` to the person.
:::

```bash
lolly tool check my-name-badge --json
lolly tool pack my-name-badge --output=my-name-badge.lolly
lolly run my-name-badge.lolly --trust-tool --name="Grace Hopper" --export=svg --output=badge.svg
```

The last line draws the packed file once, the way the person's copy of Lolly will. `--trust-tool` is the command line's form of the trust prompt.

<!--i:eti-file-plus-->
## The smallest tool

Two files make a working tool. `tool.json` lists what a person may change and `template.html` draws the result.

`my-hello-card/tool.json`:

```json
{
  "id": "my-hello-card",
  "name": "Hello card",
  "version": "1.0.0",
  "engineVersion": "^1.0.0",
  "status": "community",
  "render": { "width": 1200, "height": 630, "formats": ["svg", "png", "pdf"] },
  "inputs": [
    { "id": "heading", "type": "text", "label": "Heading", "default": "Hello" },
    { "id": "background", "type": "color", "label": "Background", "default": "#2a1a5e" }
  ]
}
```

`my-hello-card/template.html`:

```html
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="{{background}}"/>
  <text x="600" y="350" text-anchor="middle" font-size="96" font-weight="700"
        font-family="sans-serif" fill="#ffffff">{{heading}}</text>
</svg>
```

The rules for every tool:

- **The seven fields above are required**: `id`, `name`, `version`, `engineVersion`, `status`, `render` and `inputs`. [Tool manifests](/info/tool-manifest.html) lists the optional ones.
- **The id starts `my-`**, in lower case with hyphens. Lolly keeps that prefix for tools a person makes for themselves, so no catalogue tool can take the same id later. The folder has the same name. An id is permanent: a changed tool keeps its id and raises its `version`.
- **Use `community` for `status`** in a tool outside a catalogue.
- **Each input needs an `id` and a `type`.** Give it a `label` too, and a `default` that draws a finished piece, because the tool opens on its defaults.
- **The template prints an input as `{{id}}`**, escaped. A name that matches no input draws nothing.
- **Give the template an `<svg>` root** when the piece is a graphic. The command line then draws SVG with no browser, which is what `lolly tool check` renders.

<!--i:eti-sliders-->
## Input types

Each declared input becomes a control in the sidebar, a link parameter and a command line flag with the same `id`.

| Type | The value the template and hooks receive |
| --- | --- |
| `text` | a string |
| `longtext` | a string, edited in a larger box |
| `number` | a number; `min` and `max` bound it |
| `boolean` | `true` or `false` |
| `color` | a hex colour string |
| `select` | one of `options[].value`, a string |
| `asset` | an asset from the library; print its address with `{{asset id}}` |
| `date` | an ISO date string |
| `time` | an `HH:MM` string |
| `datetime-local` | an ISO date and time string |
| `url` | a string |
| `blocks` | a list of rows, each an object of the `fields` you declare |
| `vector` | an object of numbers, one per declared field |
| `file` | the person's own file: `name`, `mime`, `size` and `bytes` |
| `table` | `columns` and `rows`, both chosen by the person |

Any input may have a `showIf`, so that it appears only while other inputs have given values. [Tool inputs](/info/tool-inputs.html) covers every property.

<!--i:eti-flask-->
## A worked example with a hook

A template prints values and tests them with `{{#if}}`. Anything that needs a calculation goes in `hooks.js`. This badge works out the initials from the name, and a text size that fits.

`my-name-badge/tool.json`:

```json
{
  "id": "my-name-badge",
  "name": "Name badge",
  "description": "A badge for an event: a name, a role and the initials in a circle.",
  "version": "1.0.0",
  "engineVersion": "^1.0.0",
  "status": "community",
  "hooks": { "onInit": true, "onInput": true },
  "render": { "width": 900, "height": 560, "formats": ["svg", "png", "pdf"] },
  "examples": [
    { "label": "Speaker", "values": { "name": "Ada Lovelace", "role": "Speaker", "accent": "#0f766e" } },
    { "label": "One-word name", "values": { "name": "Prince", "role": "Guest", "showRole": false } }
  ],
  "inputs": [
    { "id": "name", "type": "text", "label": "Name", "default": "Sam Carter" },
    { "id": "role", "type": "text", "label": "Role", "default": "Attendee", "showIf": { "showRole": true } },
    { "id": "showRole", "type": "boolean", "label": "Show the role", "default": true },
    { "id": "accent", "type": "color", "label": "Accent", "default": "#2a1a5e" }
  ]
}
```

`my-name-badge/template.html`:

```html
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560" width="900" height="560">
  <rect width="900" height="560" rx="32" fill="#ffffff"/>
  <rect width="900" height="150" rx="32" fill="{{accent}}"/>
  <rect y="118" width="900" height="32" fill="{{accent}}"/>
  <circle cx="450" cy="150" r="84" fill="#ffffff" stroke="{{accent}}" stroke-width="8"/>
  <text x="450" y="174" text-anchor="middle" font-size="68" font-weight="700"
        font-family="sans-serif" fill="{{accent}}">{{initials}}</text>
  <text x="450" y="350" text-anchor="middle" font-size="{{nameSize}}" font-weight="700"
        font-family="sans-serif" fill="#1a1a1a">{{name}}</text>
  {{#if showRole}}<text x="450" y="430" text-anchor="middle" font-size="40"
        font-family="sans-serif" fill="#555555">{{role}}</text>{{/if}}
</svg>
```

`my-name-badge/hooks.js`:

```js
// Works out what the template cannot: the initials, and a name size that fits the badge.
function derive(model) {
  // The model is a list of inputs, each with an id and a value.
  var values = Object.fromEntries(model.map((input) => [input.id, input.value]));
  var name = String(values.name || '').trim();
  var words = name.split(/\s+/).filter(Boolean);
  var initials = words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
  var nameSize = Math.max(44, Math.min(84, Math.floor(1500 / Math.max(name.length, 1))));
  return { initials: initials, nameSize: nameSize };
}

function onInit({ model }) {
  return derive(model);
}

function onInput({ model }) {
  return derive(model);
}
```

`examples` lists value sets that show the tool's range. `lolly tool check` draws each one, so an example is also a test.

<!--i:eti-code-->
## What a hook may return

A hook is a top-level function with a known name. Flag each one in the manifest's `hooks` object, as `"hooks": { "onInit": true, "onInput": true }` does above. A `hooks.js` that the manifest does not flag never runs.

- **`onInit`** runs once when the tool opens and has 5 seconds. **`onInput`** runs after each change and has 2 seconds.
- **Both return a plain object, or nothing.** A key that matches an input `id` changes that input. Any other key becomes a value the template prints by name, as `initials` and `nameSize` are above.
- **`model` is a list**, one entry per input, each with an `id` and a `value`. Build the values first, as the example does. `model.name` is always `undefined`.
- **`host` is the only door out.** A hook reads and writes through `host.*` ([Host API](/info/host-api.html)). Check that an optional API exists before calling it, `if (host.text)`, or list it in the manifest's `requires`.
- **Escape what you hand to a raw `{{{name}}}`.** Two braces escape a value for you; three print markup as given.

[Tool hooks](/info/tool-hooks.html) has the full contract, including the export hooks.

<!--i:eti-shield-check-->
## What is refused

A shared tool's hooks run apart from the page, in a strict worker, whoever wrote them. Code that reaches past the values and `host` fails there, so the check reports it first.

| In `hooks.js` | Use instead |
| --- | --- |
| `document`, `window`, `navigator`, `localStorage`, `Image` and the other page globals | the `model` values and `host` |
| `fetch`, `XMLHttpRequest`, `WebSocket` | `host.net`, with each host named in the manifest's `network.allowlist` |
| `indexedDB`, `localStorage` | `host.state` |
| `eval`, `new Function`, `import()`, `require()` | code written in `hooks.js` itself |
| `"module": true` in `hooks` | a classic script with top-level functions |

Lolly also refuses an id that a catalogue tool already uses, a file name with characters outside letters, digits, `.`, `_` and `-`, and a folder of more than 512 files or 64 MiB.

<!--i:eti-search-->
## Read the check

`lolly tool check <folder|file.lolly>` reads the manifest, the template and the hooks. It then draws the tool at its defaults and at each example, with the hooks in the strict worker. It exits 0 when no finding is an error, 1 when one is and 2 for a wrong invocation. Warnings do not fail the check. `--out-dir=<dir>` keeps each drawing, so the agent can look at the result.

With `--json` the one document on standard output has the report in `result`:

```json
{
  "version": 1,
  "source": { "kind": "folder", "path": "/work/my-name-badge" },
  "tool": { "id": "my-name-badge", "name": "Name badge", "version": "1.0.0" },
  "ok": false,
  "counts": { "errors": 1, "warnings": 0 },
  "findings": [
    {
      "code": "hooks.realm",
      "severity": "error",
      "file": "hooks.js",
      "line": 4,
      "message": "hooks.js uses \"document\", which does not exist where a shared tool's hooks run.",
      "fix": "Remove the use of document and work from the values and the host bridge the hook is given."
    }
  ],
  "renders": [
    { "name": "defaults", "format": "svg", "ok": true, "bytes": 1304 }
  ]
}
```

Branch on `code`, never on `message`. A code keeps its meaning; new codes may be added. Errors come first, then findings in file and line order.

| Code | Severity | What was found |
| --- | --- | --- |
| `files.missing` | error | `tool.json` or `template.html` is absent |
| `files.name` | error | a file name has a character a tool file cannot use |
| `files.size` | error | the folder is past 512 files or 64 MiB |
| `manifest.json` | error | `tool.json` is not JSON |
| `manifest.schema` | error | a field is missing, unknown or of the wrong type |
| `id.catalog` | error | the id belongs to a catalogue tool |
| `id.namespace` | warning | the id does not start `my-` |
| `input.unused` | warning | no template or hook reads a declared input |
| `input.reserved` | warning | an input id is a reserved link parameter, so a link cannot set that input |
| `template.undeclared` | warning | the template prints a name that matches no input, in a tool with no hooks |
| `hooks.missing` | error | the manifest flags hooks and there is no `hooks.js` |
| `hooks.undeclared` | warning | there is a `hooks.js` the manifest does not flag |
| `hooks.module` | error | the manifest asks for module hooks |
| `hooks.realm` | error | a hook uses a page global |
| `hooks.ambient` | error | a hook reaches the network, storage or dynamic code directly |
| `hooks.effect.clock` | warning | a hook reads wall-clock time (`Date.now`, `new Date`, `Date()`, `performance.now`), which can drift between runs |
| `hooks.effect.random` | warning | a hook calls ambient randomness (`Math.random`, `crypto.randomUUID`, `crypto.getRandomValues`), which varies between runs |
| `hooks.model` | warning | a hook reads `model.<input id>` |
| `requires.missing` | error | a hook calls an optional `host` API unguarded and `requires` does not list it |
| `requires.unused` | warning | `requires` lists an API the hooks do not need |
| `tool.load` | error | the engine refused to load the tool, for example an `engineVersion` range it is outside of |
| `render.failed` | error | a drawing at the defaults or at an example failed |
| `render.skipped` | warning | the tool needs a camera, a microphone or the person's file, so nothing was drawn |

<!--i:eti-package-->
## Pack and hand over

`lolly tool pack <folder>` writes `<id>.lolly` in the working folder, or the file named by `--output`. `--made-by=<name>` records who made the tool, which the trust prompt shows. The command refuses while the text checks find an error and never replaces a file without `--force`. The file has the layout Lolly writes when a person shares a tool, so the app opens it the same way.

Tell the person three things with the file:

- **Open the file in Lolly**, by dropping it on the app or choosing Open. Lolly asks **Trust this tool?** before any of its code runs.
- **What the tool makes** and which fields they can change.
- **That you wrote the hooks**, if there are any, so they can read them or ask someone to.

[Publish and localize a tool](/info/tool-publishing.html#sharing-a-tool-without-a-catalog-lolly) describes the same file from the person's side.

<!--i:eti-link-->
## With the MCP server

An agent with no terminal does the same loop through three tools of the [MCP server](/info/mcp.html). The files go in the call as text, so no folder is needed.

| Tool | What it returns |
| --- | --- |
| `lolly_scaffold_tool` | Starting files for a `badge`, `card`, `label`, `chart` or `poster`, with an id made from the name you give. They pass the check as they are. |
| `lolly_check_tool` | The report above, plus each drawing as SVG text. |
| `lolly_make_tool` | The `.lolly` as a resource, read back before it is returned. With any error it returns the report and no file. |

```json
{
  "name": "lolly_check_tool",
  "arguments": {
    "files": [
      { "path": "tool.json", "text": "{ \"id\": \"my-hello-card\", ... }" },
      { "path": "template.html", "text": "<svg ...>...</svg>" }
    ]
  }
}
```

- **`files` is a list of `{ path, text }`.** A file under `assets/` may send `base64` in place of `text`. A path uses letters, digits, `.`, `_` and `-`, at most three parts deep.
- **One call takes 24 files**, 256 KiB a file and 1 MiB together. A larger tool is checked and packed on the command line.
- **The report's `source.kind` is `request`** and its `path` is empty. Everything else matches `lolly tool check --json`.
- **A hosted server does not run `hooks.js`.** It still reads the file and reports `hooks.realm`, `hooks.ambient` and the rest. The drawing is left out with a `render.skipped` warning, and `hooks` in the result is `not-run`. A server on your own machine runs hooks in the strict worker and draws.
- **A tool that loads from a network address is not drawn** on any server: a picture, stylesheet or script loaded by address, or a manifest that asks for `network`. The check reports `render.skipped`.
- **The check draws the defaults and up to five examples.**

The scaffolds are places to start. Nothing here judges whether the finished piece looks right, so look at each drawing before you hand the file over.

<!--i:eti-info-->
## Limits

- **The command line draws a packed hand-written tool as SVG and the data formats.** PNG and PDF come from the app, where the person opens the file.
- **The check draws with no browser.** A tool whose template is an HTML layout is checked as HTML: the template and hooks run, and the layout itself is not looked at.
- **Files under `assets/` are included in the pack but not opened by the check.** Try the packed file in Lolly when the tool depends on them.
- **A passing check is not a review.** It finds what stops a tool working. Whether the piece looks right is for `--out-dir` and your own eyes.
