# CLI reference

This is the reference for the `lolly` command: exit codes, the `--json` envelope, global flags, environment variables, file verification, the document and picture verbs, local state and shell completion. If the command is new to you, start at the [lolly CLI](/info/cli.html) page.

For a fixed Lolly Design document, `--width=210 --height=297 --unit=mm` resizes the target artboard to A4 at 96 CSS px per inch. Use `--s=<id or position>` to choose an artboard; without `--s`, all artboards must share one size and all are resized. The flags keep the children at their existing positions. A document with a timeline is the exception: there the flags set the size of the output, and the composition is scaled to fit, so a movie can be drafted at a smaller size. A document with `$responsive` keeps its staging path, including `--size=WIDTHxHEIGHT`. `lolly check` takes the same `--size`, or `--sizes=<size set>`, stages the document at each size and says in every finding which size the finding is for; with neither flag the document is checked at the size the template was drawn at.

Design artboard PNG, JPEG and WebP exports use `documentDpi` when `documentUnit` is mm, cm, in or pt. `--dpi` overrides that density for one run. Pixel documents keep their pixel size. PDF pages use the artboard at 0.75 pt per px. Saved `__export_*` keys do not set the terminal export size; a conflicting saved size produces a note with the way to change the artboard.

<!--i:eti-checklist-->
## Exit codes

Every command returns one code per outcome, so a pipeline can branch on the code instead of reading stderr. The meanings are fixed: a new code can be added, but an existing code does not change meaning without a major version.

| Code | Name | Meaning | What to do |
|---|---|---|---|
| 0 | `OK` | The requested thing was produced. | Carry on. |
| 1 | `FAILED` | It was possible, it ran and it failed: a hook threw, or the render produced nothing. A gate inside a tool's own hook (`--verify`) fails this way too. | Read the message; fix the input or the tool. |
| 2 | `USAGE` | Wrong invocation: unknown tool, undeclared format, missing argument, unreadable path or a `learning build` source that only a change to the module can fix (`LEARNING_NO_RENDITION`, `LEARNING_DEVICE_FILE`, `LEARNING_LOCAL_PATH`). | Fix the command line. |
| 3 | `UNAVAILABLE_HERE` | Impossible in **this** installation: no browser, an unmet capability, a paint-tier render that could not produce the file, an on-device model that is not staged (`MODEL_NOT_STAGED`, `MODEL_NOT_INSTALLED`), a runtime this install does not carry (`CAPABILITY_UNAVAILABLE`), `--hdr` with `--durable` (`HDR_DURABLE_UNAVAILABLE`) a `learning build` source this install cannot render (`LEARNING_FORMAT_UNAVAILABLE`, `MOTION_RENDERER_UNAVAILABLE`), or a Node release older than the one with the Brotli fix on its line (`NODE_UNSUPPORTED`, before any work, `--version` included). | Retry on a runner that has what is missing. |
| 4 | `REFUSED` | A protective check this shell ran said no. | Read the findings; do not ship the file as it is. |
| 5 | `NOT_FOUND` | A legitimate negative answer: `validate` found no credential, `rebrand compile` has a deck that needs review, `check` has findings to review and no errors. With `--json`, the envelope carries the full result and `ok: false`. | Look at the result; it is an answer, not an error. |
| 6 | `AUTH` | A missing or wrong password or passphrase. | Supply the secret. |
| 70 | `INTERNAL` | An unclassified exception: a bug in Lolly. | Report it; do not retry. |

::: details Everything that exits 4
- the bytes were not the format claimed, or a credential is present but broken;
- `--strict` promoted a gate-class warning, or `--depth=float` was asked of an 8-bit render;
- `lolly check` found an error, or any warning under `--strict` (the writing score, `verify.writing-score`, never counts);
- `lolly package` met a Lolly Design document whose pictures have no bytes or are not catalog ids, or an output that already exists;
- `lolly compose` refused a spec (with the JSON pointer of the key) or met an output that already exists;
- `lolly intent` refused a request, or a surface is not ready. The full answer is still on stdout;
- a Lolly Design document's authoring keys could not be lowered (`AUTHORING_INVALID`);
- `--password` on a file that cannot carry one (`PASSWORD_UNAVAILABLE`), or a file that came back without its lock (`PASSWORD_NOT_APPLIED`). Nothing is written;
- a render whose sources still need a rights decision; it still writes its file. `learning build` does the same and lists those blocks in `result.rightsDecisionsRequired`.
:::

Messages go to stderr; `--verbose` (or `DEBUG=1`) adds stack traces. An input that fails validation lists each field at fault. When a command takes a list of files, the exit code is the worst file's.

A value you typed that an input does not accept, or a picture you gave that cannot be found, is reported before anything is drawn, one line for each with what is accepted:

```
--certKind: "participation" is not an option. Options: completion, achievement, award, appreciation.
```

The run then goes on, and the message ends "From Lolly 1.5 this stops the run." With `--strict` the run stops there with exit `2` and writes no file. Only a value you supplied is checked: a field you left out takes its default.

A still of a timed document keeps its first frame. For PNG, JPEG, WebP, SVG and PDF, `STILL_AT_START` warns on stderr that the document moves. Use `--sampletimes=0,1,2` for stills at chosen times in seconds, before the timeline ends. Several samples produce a ZIP, or pages in a PDF. A still with no sampling keeps its bytes and exits `2` under `--strict`.

A hook's input notice with tone `error` produces the gate warning `INPUT_NOTICE_ERROR` on stderr. With `--strict`, the export is refused with exit `4` before the output is written. Other notice tones remain notes.

`lolly system import` requires at least one readable colour, including with `--dry-run`. A file with no readable colour exits `2` with `NO_COLOUR`; no design system is created or activated. A dry run reports the colour and token counts. Its JSON result includes `counts.colours` and `counts.tokens` for an accepted file; a refused file reports the counts in the error message.

- `--dry-run --json` returns proposed colour roles, a mode group and font slots in `result.mapping` when the file has choices to review, without storing or activating a design system.
- `--map=<file>` applies the reviewed JSON from a dry run. `--map=suggested` applies the proposal as offered. Without `--map`, import leaves the file's roles unchanged and reports how many mappings are proposed.

<!--i:eti-code-->
## The --json envelope

`--json` puts **one JSON document on stdout and nothing else**; every human line moves to stderr. It works on `list`, `describe`, `assets`, `validate`, `smoke`, `batch`, `preflight`, `models`, `mix`, `music`, `speak`, `transcribe`, `moments`, `ocr`, `detect-ai`, `reword`, `rebrand`, `read`, `check`, `compose`, `look` (with `--output`), `sample`, `trace`, `tool`, `system`, `start`, `files`, `prepare`, `learning`, `intent`, `projects` and `reports`, and on `measure --text`, `measure --text-layers` and `package` of a Lolly Design document.

It is **not** available on a render, because a render's stdout is the file; asking for both is a usage error. `lolly speak --out=- --json` is refused for the same reason.

Every command uses this envelope, except `ocr`, `detect-ai` and `reword`, which emit a smaller `{ "ok": true, "command": …, … }` document with no `schemaVersion` or `warnings`:

```json
{
  "schemaVersion": 1,
  "command": "validate",
  "ok": true,
  "engine": "1.115.0",
  "cli": "0.1.0",
  "result": { },
  "warnings": [{ "code": "UNKNOWN_FLAG", "message": "…", "kind": "usage" }],
  "error": null
}
```

The two version strings are whatever this installation runs; read them from the envelope.

The envelope covers the **failure** path too. A missing file, an unknown tool or a crash still leaves a complete document on stdout, so `lolly … --json > r.json` never leaves an unparseable file. On that path `result` is `null` and `error` is filled in:

```json
"error": { "code": "UNAVAILABLE_HERE", "exit": 3, "kind": "FORMAT_UNAVAILABLE", "message": "…" }
```

Branch on `error.kind` and `error.exit`, never on `error.message`, whose wording can change. `ok` mirrors the exit code, so a valid answer can be `ok: false`: `validate` reporting no credential exits `5` with a full `result`.

**Compatibility rules.** Keys may be added inside `result`, `error` and `warnings` at any time, and enum values may be added, so ignore unknown keys and keep a default branch. `schemaVersion` goes up only when a key is removed, retyped or changes meaning.

### Discovery, for an agent

```bash
lolly list --json                 # every tool, and what this installation can do
lolly describe qr-code --json     # one tool's full input schema
```

`list --json` carries a `result.environment` block: the engine and CLI versions, the content root, the host capabilities this shell provides, the browser-free formats and a per-tier report (`domFree`, `raster`, `desktop`, `browser`, `images`) with the reason for each missing tier. Each tool carries `capabilities`, `unmetCapabilities`, `nativeFormats` and `runnableHere`, so an agent can tell that `screencap` will exit `3` here **before** it tries.

`describe --json` returns each input's declared spec plus three things the manifest cannot know: `flag` (the command-line spelling), `urlParam` (the compact alias, when the tool declares one) and `syntax` (how to write a non-scalar value). For an input whose id is also a reserved flag (`width`, `height`, `format`), `flag` is `--input.<id>=` and `shadowedByReservedParam` is `true`, because the bare id would set the export size instead.

<!--i:eti-sliders-->
## Global flags

These work on every command:

| Flag | Meaning |
|---|---|
| `--json` | One JSON envelope on stdout instead of human text ([above](#the-json-envelope)). Not valid on a render. |
| `--quiet` | Suppress non-error stderr: progress notes, warnings, the byte-count line. Errors still print. |
| `--verbose` | Diagnostics and stack traces. `DEBUG=1` is an alias. |
| `--strict` | Promote this run's warnings to a failure after the work is reported: exit `2` for a usage-class warning, `4` for a gate-class one. |
| `-h`, `--help`, `-v`, `--version` | Recognised anywhere in the arguments. |
| `--` | Ends option parsing. Everything after it is positional, which is the only way to pass a `longtext` value that itself starts with `--`. |

A flag that takes a value is refused in its bare form rather than read as `"1"`: `lolly qr-code --output` is an error, not a file called `1`. `NO_COLOR` is honoured alongside the terminal check. Render flags are listed in [Render with the CLI](/info/cli-rendering.html#flags). One of them, `--allow-browser-free`, accepts a picture drawn without a browser that may differ from the app's, where the CLI would otherwise refuse it; the CLI warns and records the acceptance in the Content Credential, and still refuses a picture that would be wrong.

<!--i:eti-cpu-->
## Environment variables

Where a flag and a variable set the same thing, the flag wins. `--trust-anchor` is the exception: it adds to the roots in `LOLLY_TRUST_ANCHOR`. When the variables that decide where the CLI reads and renders are set, `lolly list --json` reports them under `result.environment.env`.

| Variable | Effect |
|---|---|
| `LOLLY_ROOT` | The content root to read tools and the catalog from ([A standalone CLI](/info/cli.html#a-standalone-cli-carries-no-tools-and-no-catalog)). |
| `LOLLY_PROFILE` | The content profile: which tool packs and catalog a checkout uses. |
| `LOLLY_STATE_DIR` | Where saved sessions and terminal design systems live ([below](#where-saved-sessions-live)). `LOLLY_TUI_DIR` is the old name. |
| `LOLLY_RENDERER` | `auto` (default), `desktop` or `chromium`: which paint renderer to use. |
| `LOLLY_DESKTOP_BIN`, `LOLLY_RENDER_SERVER` | An app executable in an unusual place, or the app's `render.json` directly. |
| `LOLLY_BROWSER_PATH`, `LOLLY_BROWSER_CHANNEL` | A browser binary to use, or an installed channel such as `chrome`, instead of the downloaded Chromium. |
| `PLAYWRIGHT_BROWSERS_PATH` | Where `lolly install-browser` puts Chromium. |
| `LOLLY_BROWSER` | The browser `lolly app` opens, as a path or a command name ([below](#open-the-app-in-your-installed-browser-lolly-app)). It has no effect on rendering. |
| `LOLLY_WEB_DIST`, `LOLLY_WEB_BASE` | A built web shell somewhere else, or the address of one you serve. |
| `LOLLY_EXPORT_IDLE_TIMEOUT`, `LOLLY_CLI_TIMEOUT` | Seconds without progress before a Chromium export stops; the desktop renderer's timeout. |
| `LOLLY_TIER_B_DEBUG` | `1` keeps the headless page's logs, like `--tier-b-debug`. |
| `LOLLY_TRUST_ANCHOR` | Extra trust roots for `validate`, as a `PATH`-style list. |
| `LOLLY_SIGN_KEY`, `LOLLY_SIGN_CERT`, `LOLLY_SIGN_KEY_PEM`, `LOLLY_SIGN_CERT_PEM`, `LOLLY_SIGN_KEY_PASSWORD` | A signing identity ([Signing from the terminal](/info/cli-signing.html#the-two-flags-and-five-variables)). |
| `LOLLY_MODELS_DIR`, `LOLLY_MODELS_BASE` | Where on-device models are read from, and the host they are fetched from. |
| `LOLLY_ORT_EP`, `LOLLY_ORT_THREADS` | An accelerated model provider (`coreml`, `cuda`), and a thread cap per model session. |
| `LOLLY_HOOK_WORKER` | `1` runs tool hooks in a worker thread. |
| `SOURCE_DATE_EPOCH` | The time written into `.lolly` zip entries by `lolly package`. |
| `NO_COLOR` | Plain text output. |

<!--i:eti-badge-check-->
## Verify a file (lolly validate)

`lolly validate` is the read side of [Content Credentials](/info/content-credentials-identity.html) and runs on this machine:

```bash
lolly validate ./poster.pdf
lolly validate ./poster.pdf --json
lolly validate ./poster.png --deep
lolly validate ./poster.pdf --trust-anchor=./corp-root.pem
lolly validate ./poster.svg --no-default-anchors    # trust only what you pinned
```

The summary says whether the file was made with Lolly and is unchanged since. The exit code is `0` when the file matches what was signed, even with an expired certificate. Lolly signs with short-lived on-device certificates, so any other rule would fail every gate on Lolly's own correct output within a month. The code is `4` when a credential is present and the bytes no longer match the credential, `5` when there is no credential and `2` when the path could not be read. `--strict` makes an expired certificate exit `4`. `--require=none` turns off verdict-based exit codes ("just tell me what is in this file").

### The six findings

Validation does not check the painted page, contrast, house rules or text that overflows. The final lines point to `lolly check` for those checks. With `--json`, `result.notChecked` lists `painted-page`, `contrast`, `house-rules` and `text-overflow`.

Under the verdict, every report prints six lines in one fixed order. They are the same six answers the app's Verify view gives, in the same words:

```bash
$ lolly validate ./photo.jpg
./photo.jpg  [jpeg]
○ No Content Credentials found
  no Content Credentials found
  Credential: Not signed
  Made with: TestCam (Stated in the file)
  AI: Nothing declared
  Licence: CC BY 4.0 (Stated in the file)
  Personal data: Location recorded (Stated in the file)
  Hidden content: None found
```

| Line | The question |
|---|---|
| `Credential` | Is the file signed, and is the file unchanged since? |
| `Made with` | Which software or device made the file? |
| `AI` | Does anything declare or suggest AI? |
| `Licence` | Which terms does the file state for itself? |
| `Personal data` | Does the metadata record a place, a name or a device? |
| `Hidden content` | Does the file hold anything that does not show when viewed? |

All six lines always print. A line with nothing found says so (`Licence: None recorded`), because nothing found is a different answer from a check that never ran. The words in brackets say how strong the evidence is:

- **Signed**: a credential whose bytes still match.
- **Credential, not verified**: a credential is there but did not verify in full.
- **Stated in the file**: metadata, which anyone can edit.
- **Hint**: a marker or a packaging match.
- **Estimated on this device**: analysis run here, such as the `--deep` scan.

A stated licence is what the file says about itself. Permission to reuse is not checked. The terminal analyses no text, so the `AI` line rests on what the file declares, how the file is packaged and, with `--deep`, a watermark the scan decoded. `--verbose` prints one sentence under each line. The findings never change the exit code.

### Which anchors produced the verdict

Every report says which anchor set it used. The default is the **Lolly CA root**, the **vendored C2PA known-certificate list** (camera makers and the big generators) and anything you pinned. The app's Verify view uses the same set:

```bash
$ lolly validate ./qr.svg
./qr.svg  [svg]
✦ Made with Lolly - credential intact, file unchanged since export
  …
  ℹ signingCredential.untrusted - signing certificate untrusted - an ephemeral on-device key, not a CA-issued identity
  Trust anchors: C2PA known-certificate list (54) · pinned: none · Lolly CA root

$ lolly validate ./qr.svg --no-default-anchors
  …
  Trust anchors: no built-in anchors · pinned: none · Lolly CA root NOT pinned
```

Both exit `0`. The file is signed with an on-device key that chains to nothing. That is expected for a terminal render and is not damage. [Signing from the terminal](/info/cli-signing.html) shows how to sign with a name a recipient can verify.

::: details Every lolly validate flag
| Flag | Meaning |
|---|---|
| `--json` | The shared envelope. `result.files[]` holds one record per file: `verdict` (the stable slug), `resolved` (the engine's verdict), `report` (the full verifier output), `metadata` (the `--metadata` report, or `null`), `anchors` and `findings` (the six findings in their fixed order, each with `id`, `label`, `state`, `tone`, `strength`, `strengthLabel`, `word`, `detail`, `names` and `evidence`). A file that could not be read gets a record with its own `error`, so one typo does not hide nine results. |
| `--deep` | Also run the neural pixel-watermark scan (TrustMark, Content Seal and the Lolly durable mark). Needs the headless Chromium and a built web shell, and is **advisory**: it never changes the exit code. |
| `--trust-anchor=<root.pem>` | Trust another root certificate, such as your organisation's CA. Repeatable; `$LOLLY_TRUST_ANCHOR` adds more as a `PATH`-style list (`:` on Unix, `;` on Windows), and a leading `~` expands. A pinned root that cannot be read stops the run (exit `2`) rather than quietly weakening the verdict. |
| `--no-default-anchors` | Trust **only** what you pinned. With nothing pinned, every signer reads untrusted: the bare-trust check, which confirms a green verdict came from a root you chose. |
| `--require=credential\|none` | `credential` (the default) gates the exit code on the verdict; `none` reports what is in the file and exits `0` when it could be read. |
| `--metadata` | Also report what else is in the file ([below](#metadata-what-else-is-in-this-file)). |
| `--rebuild=<session.lolly>` | The reproducibility receipt: render the session again here and report `IDENTICAL` (exit `0`) or `DIFFERENT` (exit `1`) with every reason it could check: engine version, tool version, a font that resolves differently, a different design system or the offset where the content first differs. `svg`, `emf`, `eps`, `dxf` and `csv` only; a raster or PDF is refused with exit `2`, because those bytes come from a browser engine. See [Reproducibility](/info/reproducibility.html#prove-it-yourself). |
:::

### --metadata: what else is in this file

Use `--metadata` before you send a file on. Besides the credential verdict, it reports:

- **Embedded metadata**: EXIF, XMP and IPTC fields, a GPS fix if the file records one, an AI source-type *declaration* if the generator wrote one and any bytes after the container's end. Fields the engine considers personally identifying are marked.
- **PDF structure**: pages, page sizes, fonts, images, annotations, the Info dictionary, whether an XMP packet is present and how much text can be extracted. Pages with no text layer are named as scans that need OCR.
- **Text in the file but not visible on the page**: a failed redaction, where a black bar covers words that are still in the content stream. The report says where those words are and quotes them back. It cannot say why they are there.

```bash
lolly validate ./contract.pdf --metadata
lolly validate ./photo.jpg --metadata --require=none    # report only, never a gate
```

| | `--metadata` | `--deep` |
|---|---|---|
| Reads | Embedded fields, PDF structure, hidden text | Pixel watermarks: TrustMark, Content Seal, the Lolly durable mark |
| Needs | Nothing extra | The headless Chromium and a built web shell |
| Changes the exit code | Under `--strict`: hidden text, a GPS fix or bytes after the container exit `4` | Never |

::: note What this report does not check
- **No invisible or neural watermark detection runs under `--metadata`.** SynthID is not detected by Lolly at all.
- The hidden-text pass covers one case: text under an opaque shape that covers most of the line. Text hidden by an invisible render mode, a clip path, white-on-white colour or a bar drawn tight around the glyphs is not reported.
- PDFs are read to 25 pages. A longer document's report says how many pages it read and claims nothing about the rest.
- A file too broken to parse gives fewer findings plus an explicit "this report is incomplete" line, never a crash and never a clean bill of health.
:::

Every report ends with what it did **not** check, because nothing found is not the same as nothing there.

<!--i:eti-file-->
## Document verbs

The versioned document API works without rendering a tool to pixels:

```bash
lolly schema qr-code
lolly compile qr-code --inputs=inputs.json > document.json
lolly validate document.json --document
lolly inspect document.json
lolly measure document.json
lolly diff before.json after.json
lolly optimize export.png --format=png --output=clean.png
lolly package document.json --output=session.lolly
```

`compile` emits the hydrated, typed document plus warnings, and `schema` emits its JSON Schema. `inspect`, `measure` and `diff` read meaning, not pixels. `optimize` reports the fixed stages it ran when writing a file, and `package` writes an `application/vnd.lolly+zip` share envelope.

`validate --document` checks structure and prints one JSON document on standard output, as before. The document has a `notChecked` list: `painted-page`, `contrast`, `house-rules`, `text-overflow`. Standard error says the same in two sentences and points to `lolly check`. A Lolly Design layer whose opacity is greater than 0 and less than 1 gets a warning in `warnings`: opacity runs from 0 to 100, so a fraction draws almost nothing. Checking a finished file's credential (`lolly validate <file>`) is unchanged.

A logical asset input such as `image://brand/logo`, `catalog://lolly/logo/primary` or `library://user/upload/…` resolves through the same host bridge as an ordinary render. A CLI run on a device does not resolve credentialled `cms://` or governed `net://` references; those need Lolly Work.

`lolly batch rows.csv --document=<design.json>` fills a Lolly Design template's named fields from each row and writes one file per row. `--export` or `--format` sets the format of every row, and a row's `format` cell wins. `--theme=<name>` or `--_themes=<json>` sets the colourway, light or dark and any other theme group for every row, spelled as on `lolly run`. A `theme` or `_themes` column sets them for one row and is laid over the command's choice group by group. A batch refuses `--themes`, and a tool CSV with no `--document` or `--tool` refuses `--export` and `--format`, because its rows state their format in a `format` column.

On `lolly run`, `--theme=<name>` can stay beside `--themes=<a,b>` when the two pick from different groups, and every file then keeps the held theme: `--theme=beach --themes=light,dark` writes a light file and a dark file, both in Beach. Two flags that pick from one group are refused, and the refusal gives the `--_themes` value to type for one file. A saved session (`lolly run <file.lolly>`) still refuses the pair. In a template, a colour field bound with `"$field": {"fill": "<id>"}` sets the fill of a box or a path and `"$field": {"fg": "<id>"}` sets a text layer's colour. A binding on another kind of layer is refused with the kinds that property can drive.

`measure` and `package` also take a Lolly Design document directly, and `inspect --forensic` reports located AI clues and their coverage ([AI evidence in Lolly Verify](/info/verify-ai-evidence.html)). [Rebuild a deck from the terminal](/info/cli-decks.html) covers the Lolly Design forms.

<!--i:eti-hammer-->
## Check and pack a tool you wrote (lolly tool)

```bash
lolly tool check my-name-badge                 # the manifest, the template, the hooks, then a drawing of each example
lolly tool check my-name-badge --json          # the same report as one JSON document
lolly tool check my-name-badge --out-dir=out   # keep each drawing
lolly tool pack my-name-badge                  # write my-name-badge.lolly
lolly run my-name-badge.lolly --trust-tool --name="Grace Hopper" --export=svg --output=badge.svg
```

`lolly tool` works on one tool that is in no catalogue: a folder holding `tool.json` and `template.html`, or a `.lolly` that carries a tool. `check` reads the files and then draws the tool at its defaults and at each example in the manifest, with the hooks in the strict worker a shared tool always runs in. Each finding has a stable `code`, the file, the line where one is known and one sentence saying what to change. The exit code is 0 when no finding is an error, 1 when one is. Warnings do not fail the check.

`pack` writes the folder as one `.lolly`, in the layout the app writes when a person shares a tool. It refuses with exit 4 while the text checks find an error, when the id belongs to a catalogue tool, and when the output exists without `--force`. `--made-by=<name>` records who the file says made the tool; the app shows that name at its trust prompt.

`lolly run <tool.lolly> --trust-tool` draws a packed hand-written tool as SVG and the data formats, with every declared input as a flag. PNG and PDF come from the app. A tool made with [Share with rules](/info/create-a-tool.html) keeps its own path and its picture formats.

[Agents make tools](/info/agents-make-tools.html) lists the finding codes and the fields of the JSON report.

<!--i:eti-pin-->
## Take a document apart (lolly unpack)

`lolly unpack` reads a local PDF, an Illustrator file saved with PDF content (`.ai`), or an SVG. No catalog, design system, browser or network is needed. Linked pictures and fonts are never fetched.

```sh
lolly unpack guidelines.pdf --out-dir=out --pages=4-6,9
lolly unpack guidelines.pdf --out-dir=out --max-marks=12 --json --force
```

The output folder contains `report.json`, `text.md`, `fonts.json`, `marks/` with one SVG per mark, and `images/` with embedded pictures. Text follows the app's **Download .md** form, page after page. Font facts cover the document's embedded programs and retain the family, subset and embedding facts the reader found. Font programs are not written because a font lifted from a document is somebody's licensed file.

The report uses `unpack-report-v1`. Its source holds the file name, SHA-256, kind, page count and title when present. Each mark records its file, one-based source page and fills under that source hash. No licence is assigned, and lifted files carry no credential or imprint. Each mark from a PDF also gives its `kind` (`logo`, `table`, `outlined-text`, `panel` or `drawing`), a `score` from 0 to 1 that rises when the mark repeats across the pages read and falls when body text runs into the mark, and `why` in plain words. A mark file draws the mark's own shapes, any other shape wholly inside its box and text that starts inside its box. `ground` gives the flat colour under the mark, which is not drawn, and `dropped` counts the text, background shapes and pictures left out. A picture kept inside a mark's box is noted with the code `mark-picture`. For a PDF, a second sentence gives the count of logos and of other drawings and the pages read, such as `Logos 2, drawings 4, from pages 20 to 26 of 80.` A fill converted from print ink also gives its `source`: the colour space, the values the document gave and a spot colourant's name. When the pages read print a colour table, `swatches` lists each colour with the standards' own name, its HEX, CMYK, spot and page, and `hexFrom` says whether the page stated the HEX, gave RGB or left only the chip beside the name.

Files are limited to 120 MiB. Without `--pages`, the first 400 pages are read; a range such as `4-6,9` reads those pages in source order, at most 400 per run. An out-of-bounds range is refused with the document's page count. `--max-marks` defaults to 40 and accepts 1 to 40. When the listing stops early, `scanned.moreMarksFrom` gives the first omitted mark's page; read from that page with `--pages`, allowing for repeated marks on that page. A complete listing reports `null`.

An existing nonempty folder is refused unless `--force` is given. That flag replaces generated files within the folder and leaves unrelated files alone. Output links that could lead outside the folder are refused. A file kind that is not read or an invalid range returns exit 2; a folder or limit refusal returns exit 4; an encrypted PDF returns exit 6; an unreadable document returns exit 1.

Without `--json`, standard output carries a few sentences with the counts and destination. With `--json`, standard output carries the report itself as one JSON document, and standard error carries the sentences. This success result is the report rather than the general CLI envelope; failures retain the CLI error envelope.

## Start from what the piece has to do

`lolly intent` takes a JSON file, or `-` for standard input, that says what a piece has to do, where it will be seen and what it has to say. It answers with the tool for each surface, the input values, what is missing and why. `--render` makes a file for each ready surface and writes the answer next to the files as `intent-resolution.json`. [Start from what the piece has to do](/info/visual-intent.html) has the format.

```bash
lolly intent certificate.json
lolly intent certificate.json --json
lolly intent certificate.json --render --out-dir=./out
lolly intent certificate.json --render --record-prompt
lolly intent certificate.json --render --no-record-intent
```

With `--render`, each file's Content Credential records the purpose, surface, tool, language, rules and vocabulary versions and the intent digest, with occasion, audience, region and the prompt as fingerprints only. `--record-prompt` records the prompt's own words instead of its fingerprint. `--no-record-intent` records nothing about the intent. `--c2pa=off` writes no credential; `--c2pa=<days>` sets its lifetime. Each run says what it recorded, read back from the finished file. `--json` gives the same as `intentRecord` on each entry in `rendered`. [What goes in the file](/info/visual-intent.html#what-goes-in-the-file) has the detail.

<!--i:eti-download-->
## Bring a design in from another service (lolly import)

`lolly import <template.json>` turns a Bannerbear V5 image template into a Design document on this device and prints what was left out, one note per line. `--output=<file>` writes the frames and report. `--mapping=<file>` writes the entry `lw render-api` reads. `--json` prints the result. See [Bannerbear templates](/info/design-import.html#bannerbear-templates). Bannerbear V2 and Placid return no design, so `lolly import` refuses them.

::: note Not run against a live account
The importer is built from public documentation and has not run against a live account.
:::

<!--i:eti-crop-->
## Look at a picture in its own coordinates

The MCP server's looking tools are also CLI verbs on the same code, so a script sees what an agent sees. Each takes an SVG, PNG, JPEG, GIF or WebP file, or `-` for standard input:

```bash
lolly design --z=… --export=svg | lolly look - --output=look.png
lolly look poster.svg --region=0,0,400,300 --grid=20 --output=corner.png
lolly sample poster.svg --points="120,80;640,400" --radius=3
lolly trace photo.jpg --max-lines=20 --design-layers --json
```

- `look` draws the picture, or one region enlarged, with a grid numbered in the picture's own units: the SVG's viewBox (for Lolly Design, the artboard pixels a layer's x, y, w and h use) or a raster's pixels. With `--json` it needs `--output`, because the picture and the envelope cannot share stdout.
- `sample` gives the colour at each point, averaged over a small disc, with the nearest colour of the active design system and its distance (ΔE in OKLab).
- `trace` gives the picture's edges as lines in the same units, longest first; `--design-layers` adds each line as a Lolly Design path layer.

<!--i:eti-folder-shared-->
## Where saved sessions live

State a tool saves during a `lolly` run stays in memory for that run. The run does read the saved sessions this machine already has. One directory serves the desktop app, the TUI and the CLI, picked in this order:

1. `$LOLLY_STATE_DIR`, when you name one.
2. `$LOLLY_TUI_DIR`, the old name for the same thing. It still works and prints a one-line note naming its replacement.
3. The desktop app's data directory, when the app is installed: `~/Library/Application Support/tools.lolly.Desktop` on macOS, `$XDG_DATA_HOME/tools.lolly.Desktop` (or `~/.local/share/...`) on Linux, `%APPDATA%\tools.lolly.Desktop` on Windows.
4. `~/.lolly`.

Sessions are in `saved-state/<slot>.json` in that directory, in the record the desktop app writes, and their pictures are files in `saved-state/previews/`; `lolly projects export` puts a session's picture back inline. A project saved in the app loads in the terminal by its slot, and one saved in the TUI opens in the app.

`lolly` writes a tool's saved state to disk only when step 1 or 2 sets the directory. A headless render then leaves no unrequested files in your home directory or the app's store. Name a directory to make a state-saving tool scriptable across runs.

Terminal design systems are kept differently. `lolly system init`, `import`, `add` and `use` store them under `design-systems/`, with the list in `design-systems.json`, in the directory the order above picks. A bare `lolly` in a terminal also records there that you have seen its start screen.

### Follow a parent design system

`lolly system link <parent>` makes a copy that follows a parent and uses it from then on. The parent is another terminal design system's id, or a file such as a shared repository's `tokens.json`. `--name=` gives the copy its name. `--follow=foundations` follows type, spacing, shape and motion only, and `--follow=font,space` follows those token groups.

`lolly system update` prints how many changes the parent has. `--apply` takes them. A value the copy changed itself is kept and listed. `lolly system unlink` stops following and keeps every value.

<!--i:eti-globe-->
## Publish a brand page

[Brand pages](/info/brand-page.html) explains what a page is for, what goes public and how to read someone else's page.

`lolly system publish --out=<dir>` writes one folder that works as a press kit and an agent kit: `index.html` with its markdown twin `index.md`, `brand.json`, `DESIGN.md`, `AGENTS.md`, `llms.txt`, `checks.json`, tokens per colourway and mode, and the logos, fonts, public brand skills and examples that may go public. Nothing leaves your machine. You read the folder and host the folder where you choose.

The source is `--file=<tokens>`, then a content profile you name with `--profile=<name>` or `LOLLY_PROFILE`, then the active terminal system. A profile is never published by default, and a pack marked as managed also needs `--manager-allows`.

::: details Every lolly system publish flag
| Flag | What it does |
|---|---|
| `--out=<dir>` | The folder to write. It must be new or empty. |
| `--origin=<url>` | The address the folder will be served from, recorded in `brand.json`. |
| `--usage-file=<file>` | The publisher's own words. A text file is the usage statement. A JSON file may hold `statement`, `contact`, `url` and `fonts`, where each family gives a `url` and `licence`. |
| `--include=<id,id>` | Logos to publish although no licence is recorded for them: your stated choice. |
| `--no-examples` | Leave out the drawn examples. |
| `--no-made-with-link` | Leave out the "Made with Lolly" link in the page's footer. It is on by default. |
| `--record-address` | After writing the folder, record `--origin` on the active terminal design system, so its [exports name the page](/info/brand-page.html#lead-back-from-your-files). Needs a plain `https` address on a named host. Off by default. Turn this on once the page is live there. |
| `--no-record-address` | Remove that setting from the active terminal design system. |
| `--name=<name>`, `--id=<id>` | Override the name and the id. |
:::

**What is held back.** A logo with no recorded licence stays out unless you name the logo with `--include`. A logo whose rights record says `own-work`, with its owner and terms, travels as "Owner-published, not an open licence" ([Publish your own marks](/info/brand-page.html#publish-your-own-marks)). A font file needs a recorded licence that allows passing the file on; `--include` does not change this rule. The page gives the name of the face and draws its specimen as vector outlines. Internal brand skills never appear. The command, `brand.json` and the page each list what was held back and why.

**What is checked.** `checks.json` holds contrast measurements of the colour pairs in every colourway and mode, and house rule checks on example documents. They do not judge a finished piece.

The same input gives the same bytes, so you can build twice and compare the folders.

<!--i:eti-monitor-->
## Open the app in your installed browser (lolly app)

`lolly app` serves a built Lolly web app from this machine and opens the app as a window of a browser you already have: Google Chrome, Chromium, Microsoft Edge, Brave or Vivaldi.

```bash
lolly app --dir=shells/web/dist      # in a checkout, after pnpm run build:web
lolly app --port=47500               # another local port
```

::: note A first step, not yet a Linux release
The command is the launcher for a Linux app that runs in the installed browser, where WebGPU is available. Nobody has tested the launcher on a Linux desktop yet, and no package installs the launcher. It runs on macOS for development.
:::

| Part | What happens |
|---|---|
| Address | `http://127.0.0.1:47474`, reachable from this machine only. The browser stores your projects for one address, so `--port` starts with none of them. |
| Web app | `--dir=<path>` is a directory that holds `index.html`. Without the flag the command looks for `web/` beside the `lolly` executable, then `shells/web/dist` in a checkout. |
| Browser | `LOLLY_BROWSER` first, then Chrome, Chromium, Edge, Brave and Vivaldi on `PATH`, then the Flatpak builds of Chrome, Chromium, Edge and Brave. |
| Profile | The window uses a browser profile of its own: `$XDG_DATA_HOME/lolly/browser`, or `~/.local/share/lolly/browser`. Your everyday browser profile is not read. |
| Security | The same Content-Security-Policy and security headers as [lolly.tools](https://lolly.tools), read from the same file. Requests for any other host name are refused. |
| End | The command ends when that browser closes. Ctrl+C stops the server. |

When a Lolly is already running on the port, a second `lolly app` opens a new window there and exits 0. When another program holds the port, the command exits 3 and asks for `--port`. The port never changes by itself, because a new port would show an empty project list.

With no supported browser, the command says which browsers work, opens the address in your default browser as an ordinary tab and keeps serving until you stop the command. No browser flag forces WebGPU on. A browser without WebGPU shows the app's own explanation.

<!--i:eti-keyboard-->
## Shell completion (lolly completion)

`lolly completion bash|zsh|fish` prints a completion script for verbs, flags and the tool ids in the active profile's catalog:

```bash
lolly completion bash > /usr/local/etc/bash_completion.d/lolly   # Homebrew bash-completion
lolly completion zsh  > ~/.zsh/completions/_lolly                # then: autoload -U compinit && compinit
lolly completion fish > ~/.config/fish/completions/lolly.fish
```

::: note The tool list is a snapshot
The list is taken when the script is generated, so run `lolly completion <shell>` again after installing new tools.
:::

After an SVG, PDF, PDF (CMYK) or EMF export, the terminal says when another face drew the words, on standard error: "Arial has no font file in this design system. 14 lines were drawn in SUSE." A face that lacks a character, such as a second script, is reported the same way: "SUSE does not have every character this line uses. 1 line was drawn in Noto Sans Arabic." The text report lists each face asked for, the face that drew the words, how they were drawn and the number of lines. `--json` is still refused on a render, since standard output carries the file; the MCP render result and the rebuild receipt carry the report as data. A family with no file that a font row gives a stand-in for is said once: "Arial is drawn with Harbour Sans, the stand-in this design system gives." A stand-in from the shared `community/stand-in-fonts` root says "Arial is drawn with Arimo, a stand-in Lolly supplies." A PNG drawn without a browser says the same. `--strict` refuses a face with no font file, exit 4, before the output file is written, and accepts a stand-in. A line drawn by the next face for a missing character is reported and not refused. The rebuild receipt carries the report too.

A named font family with no font file here stops a render, exit 4, before the output file is written, with an error such as `"Brand Grotesk" (layer "title") has no font file here, so nothing was written.` The message gives each family and, where the render shows it, the input, the Design layer or the line that asks for the family. `--missing-font=fallback` keeps the older behaviour: the words are drawn in the next face, or kept as live text in an SVG, and one warning gives the family. A generic family (`sans-serif`, `serif`, `monospace`, `system-ui`), a face the design system, the catalog or the platform has a file for, a stand-in a font row gives and a fallback font for another script never stop a render. Only the typed flag sets the choice; a link's own parameters cannot turn the check off. A rebuild draws with `fallback`, and its receipt reports the face that stood in. The check reads the text report of an SVG, PDF, PDF (CMYK), EMF, EPS, DXF or WMF export. For a picture it reads the faces of the document's SVG text and of a Design document's text layers, before any browser draws them. It does not read the words of a tool laid out in HTML when the browser render tier draws that tool as a picture, nor an SVG written with `--text=live`, whose text keeps the family's name for the reader's machine. The MCP server's `lolly_render` takes the same choice as `missingFont`.
