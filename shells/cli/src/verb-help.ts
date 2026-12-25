// SPDX-License-Identifier: MPL-2.0
/**
 * The `--help` of the document verbs (plan 291 M4): `lolly read`, `lolly check`,
 * `lolly package`, `lolly measure` and `lolly run <session.lolly>`. Each lists every flag
 * the verb takes (the sets in args.ts and design-session.ts), the input forms and the
 * exit codes, the way `lolly compose --help` does. tests/verb-help-cli.test.ts pins each
 * text against those flag sets, so a flag added to a verb without a line here fails.
 */

/** `lolly read --help`. */
export const READ_HELP = `lolly read: what a deck says, slide by slide, for an agent that rebuilds it.

Usage:
  lolly read <deck.pptx|deck.pdf|file.psd|-> [--media=<dir>] [--thumbnails] [--force] [--ocr] [--json]
  lolly read <file|-> --extract [--pages=<range>] [--max-chars=N] [--from=<block>] [--markdown] [--ocr] [--json]

Input:
  A PowerPoint deck (.pptx), a PDF or a Photoshop file (.psd) by path, or - to read the
  bytes from standard input. No catalog and no browser are needed.

Options:
  --media=<dir>    write each distinct picture once, as <sha256>.<ext>, and record its
                   path on the inventory. A file already there with the same bytes is
                   reused; one with other bytes refuses the run (exit 4)
  --thumbnails     with --media, also draw each slide there as a PNG, recorded as the
                   slide's thumbnail
  --force          replace files in --media that hold other bytes
  --ocr            read the text of pages that are pictures of their text (a scan)
                   with the text recognition model on this machine; each frame read
                   that way records the model and its confidence. Nothing is
                   downloaded: without the model the pages stay pictures and a note
                   says how to fetch it
  --json           the envelope's result is a ContentInventoryV1
                   (schemas/content-inventory-v1.schema.json). Without it, an outline:
                   each slide's text in reading order with its role, its pictures and
                   the first line of its notes

Extract:
  --extract        write blocks in reading order instead of the inventory: each page's
                   text frames, then its tables, charts, pictures and notes. A block
                   says where its words came from: written in the file, a scan's text
                   layer, or text recognition (with the model and its confidence)
  --pages=<range>  only these pages, such as 3, 1-4, 2,5-7 or 9- (to the last page). A
                   page outside the file is refused
  --max-chars=N    stop before the block that would pass N characters of text, and
                   say which block to continue from
  --from=<block>   continue from that block (an earlier run's next, such as p3.2), with
                   the same --pages
  --markdown       write the extract as Markdown rather than plain text
  --json           the envelope's result is a ReadExtractV1
                   (schemas/read-extract-v1.schema.json)

  A file's macros, scripts, controls and embedded files are never run or opened; a
  note says when the file carries any.

Exit codes:
  0  the deck was read
  1  the file could not be read: unreadable, encrypted or too large
  2  usage: an unknown or bare flag, no input, a file type it does not read,
     --thumbnails without --media, an extract flag without --extract, or a page
     range, budget or block the file does not have
  4  refused: a picture in --media holds other bytes (pass --force to replace it)
`;

/** `lolly check --help`. */
export const CHECK_HELP = `lolly check: every check for a Design document, a .lolly or an export, in one
findings list: structure, render, brand, Verify and fidelity.

Usage:
  lolly check <design.json|file.lolly|export.pdf|.pptx|.png|.jpg|.webp|.svg|->
              [--source=<deck.pptx|deck.pdf|inventory.json>] [--edits=<edits.json>]
              [--file=<tokens.json>] [--theme=<name> | --themes=<a,b|all>]
              [--kit=<partner-kit.json>]
              [--size=<width>x<height> | --sizes=<size set>] [--limits] [--sweep]
              [--proof=<proof.pdf|.svg|.png>]
              [--browser=auto|off|require] [--page-cap=N] [--ocr] [--strict] [--json]

Input:
  A Design document (.json: a layers array, {boxes} or Design input values), a .lolly,
  or an export (.pdf, .pptx, .png, .jpg, .webp, .svg) by path; the kind comes from the
  file name. - reads a Design document (JSON) from standard input.

Options:
  --source=<deck>    the deck the document recreates (.pptx, .pdf, or the inventory
                     lolly read --json wrote): the fidelity family checks that its
                     text and notes are carried over
  --edits=<file>     wording changed on purpose (needs --source): those fidelity
                     findings stay, marked excepted
  --file=<tokens.json>
                     the design system the brand family checks against, and the one
                     the render family's page resolves linked colours in. Default: as
                     lolly system context (the terminal system, else the content
                     profile's)
  --theme=<name>     check in one theme the design system declares
  --themes=<a,b|all> check in each of these themes: linked colours resolve per theme,
                     and each brand, render and Verify finding says which
  --kit=<partner-kit.json>
                     a partner kit (partner-kit-v1): the brand family also measures
                     the document's partner marks against the kit's minimum size,
                     clear space and treatments. Each is a finding to review, never
                     an error, and runs with no design system too
  --size=<width>x<height>
                     a responsive document ($responsive) is staged at this size in px
                     and then checked. Default: the size the template was drawn at
  --sizes=<size set> stage and check at every size of a size set the design system
                     declares. Each finding says which size
  --limits           stage each size again with every field at its longest allowed
                     value (its max); those findings say fieldValues "longest"
  --sweep            also check six aspects from 9:16 to 3:1 at the smallest and
                     largest area checked, each one the template serves
  --proof=<file>     draw every staged size on one sheet, findings beside each:
                     .pdf, .svg or .png
  --browser=auto|off|require
                     the render family opens the document in the web shell. auto uses
                     it when it is there, off skips it, require exits 3 without it
  --page-cap=N       artboards or pages Verify reads, 1 to 100 (default 100)
  --ocr              let Verify read the text in pictures with the cached OCR model
  --strict           Verify clues are errors, and any warning refuses
  --json             the envelope's result is a CheckReportV1
                     (schemas/check-report-v1.schema.json); without it, one line per
                     family and one per finding

Exit codes:
  0  clean
  1  a family crashed, or an export had no page that could be decoded
  2  usage: an unknown or bare flag, or a --theme the design system does not declare
  3  --browser=require on a document with no browser tier here
  4  an error finding, or any warning under --strict
  5  warnings to review (the full report, ok false)
`;

/** `lolly tool --help`. */
export const TOOL_HELP = `lolly tool: check and pack a tool you wrote, so a person can open it in Lolly.

Usage:
  lolly tool check <folder|file.lolly> [--out-dir=<dir>] [--json]
  lolly tool pack <folder> [--output=<file.lolly>] [--made-by=<name>] [--force] [--json]

A tool folder holds tool.json and template.html, and may hold styles.css, hooks.js
and assets/.

check reads the manifest, the template and the hooks, then draws the tool at its
defaults and at each example in the manifest, with the hooks in the strict worker a
shared tool always runs in. Each finding has a code, a file, a line where one is
known and one sentence saying what to change.
  --out-dir=<dir>   keep each drawing in this folder
  --json            the report as one JSON document on stdout

pack writes the tool as one .lolly: <id>.lolly in this folder, or --output. It runs
the text checks first and does not draw; run check for that.
  --output=<file.lolly>   where to write (- for stdout)
  --made-by=<name>        who the file says made the tool, shown at the trust prompt
  --force                 replace an existing file

Then: lolly run <file.lolly> --trust-tool [--<input>=value] --export=svg

Exit codes:
  0  check: no finding is an error (warnings do not fail). pack: written
  1  check: at least one finding is an error
  2  a wrong invocation: no path, an unknown flag, a file that is not a tool
  4  pack: the tool has an error, the id belongs to a catalogue tool, or the
     output exists without --force

Guide: https://lolly.tools/info/build/agents-make-tools.html
`;

/** `lolly package --help`. */
export const PACKAGE_HELP = `lolly package: a Design document as a .lolly the app reopens as the same
document, pictures and name included.

Usage:
  lolly package <design.json|-> --output=<file.lolly> [--asset=KEY=PATH]...
                [--asset-dir=<dir>] [--source=<deck.pptx|deck.pdf|deck.psd|file.lolly>]
                [--label=<name>] [--theme=<name>] [--file=<tokens.json>]
                [--force] [--allow-missing-media] [--json]
  lolly package <document.json> [--output=<file>]
                a compiled document (lolly compile <tool>) as the zip it has always been

Input:
  A Design document by path (a layers array, {boxes}, Design input values or a saved
  session), or - for one on standard input. Authoring keys ($in, $style, $stack and
  the rest) and colour references are lowered first.

Options:
  --output=<file.lolly>
                     where the package is written
  --asset=KEY=PATH   carry the picture at PATH for every layer whose image is KEY: a
                     placeholder such as photo:title, a relative path, or an upload
                     ref user/media/<sha256>, whose file must hash to that ref.
                     Repeat it, once per picture
  --asset-dir=<dir>  resolve upload refs from this folder (the one lolly read --media
                     writes)
  --source=<deck>    resolve upload refs and photo:<sha12> placeholders from the deck
                     itself
  --label=<name>     the name the app shows for the document
  --theme=<name>     the theme authored text styles and colour references resolve in
  --file=<tokens.json>
                     the design system they resolve in. Default: as lolly system
                     context (the terminal system, else the content profile's).
                     The .lolly does not carry that system, and the app opens the
                     file in its own active one, so a --file or terminal system
                     adds a design-system.not-carried note; pass the same --file to
                     lolly check and lolly run
  --force            replace an output that exists
  --allow-missing-media
                     write a picture with no bytes as a reference and say so, instead
                     of refusing
  --json             the envelope's result is a DesignPackageReportV1
                     (schemas/design-package-v1.schema.json)

Exit codes:
  0  written
  1  the file did not read back as written
  2  usage: an unknown or bare flag, a missing file, an asset argument with no key
  4  refused: a picture with no bytes, a file that is not a picture, a hash that does
     not match, a path that will not decode, an authoring key the expansion refuses, or
     an output that exists without --force
`;

/** `lolly measure --help`. */
export const MEASURE_HELP = `lolly measure: where a Design text layer's lines break and how tall it is, before
anything is drawn.

Usage:
  lolly measure --text=<string|-> --width=<px> [--height=<px>]
                [--font=sans|display|mono|<family>] [--weight=100..900] [--size=<px>]
                [--line-height=<n>] [--pad=<px>] [--tracking=<px>] [--italic]
                [--valign=top|middle|bottom] [--style=<id> [--artboard-width=<px>]]
                [--file=<tokens.json>] [--theme=<name>] [--json]
  lolly measure <design.json|file.lolly|-> --text-layers [--layer=<id>]...
                [--file=<tokens.json>] [--theme=<name>] [--json]
  lolly measure <document.json>
                a compiled document (lolly compile <tool>), inspected without
                rasterising, as lolly inspect does

Input:
  --text takes the layer's text, or - to read it from standard input so newlines and
  markup survive the shell. --text-layers takes a Design document (a layers array,
  {boxes}, Design input values or a .lolly) by path, or - for JSON on standard input.

Options:
  --text=<string|->  the text of one layer
  --width=<px>       the text box width (required with --text)
  --height=<px>      the text box height; the verdict says whether the text clips
  --font=<face>      sans, display, mono or a family name
  --weight=<n>       a CSS weight, 100 to 900 (default 700)
  --size=<px>        the font size (default 48)
  --line-height=<n>  the line height as a multiple of the size (default 1.12)
  --pad=<px>         the padding inside the box (default 8)
  --tracking=<px>    letter spacing
  --italic           set every run in emphasis, as an italic style writes *...*
  --valign=top|middle|bottom
                     where the text sits in the box (default middle)
  --style=<id>       set the layer up as an authored row with that text style
                     (title, subtitle, body, caption, label, quote, number,
                     attribution); flags given here win over the style
  --artboard-width=<px>
                     the artboard width a style's size scales with (default 1920)
  --text-layers      measure every plain text layer of the document
  --layer=<id>       with --text-layers, only this layer. Repeat it for more
  --file=<tokens.json>
                     the design system the faces and styles come from. Default: as
                     lolly system context (the terminal system, else the content
                     profile's), else the platform faces
  --theme=<name>     the theme the design system resolves in
  --json             the envelope's result is a TextMeasureV1
                     (schemas/text-measure-v1.schema.json), or for a document
                     { layers, skipped }

Exit codes:
  0  measured; a clipped verdict is data, not a failure
  1  the document could not be read
  2  usage: an unknown or bare flag, a missing --width, a value out of range, or no
     Design document
  4  refused: an authoring key the expansion refuses
`;

/** `lolly run <session.lolly> --help`. */
export const SESSION_RUN_HELP = `lolly run <session.lolly>: export a saved Design session with the app's own
exporter. The file is opened in the web shell, as a person's browser opens it, and the
download it produces is written.

Usage:
  lolly run <session.lolly> [--export=pptx|pdf|png|svg|jpg|jpeg|webp] [--output=<file>]
            [--s=<frame id or position>] [--c2pa=on|off] [--imprint=0|1] [--no-provenance]
            [--no-madewith] [--theme=<name> | --_themes=<json> | --themes=<a,b|all>]
            [--file=<tokens.json>] [--force]

Input:
  A .lolly saved from the Design tool or written by lolly package. A reusable tool
  .lolly takes lolly run <tool.lolly> --trust-tool instead.

Options:
  --export=<format>  pptx, pdf, png, svg, jpg, jpeg or webp (default png)
  --output=<file>    where the file is written. Default: standard output. Its folder
                     must exist: a missing one is refused before a browser starts
  --s=<frame>        one frame, by id or 1-based position. A one-image format from a
                     deck of several frames takes the first and warns
  --c2pa=on|off      Content Credentials on or off (default: the app's own)
  --imprint=0|1      the pixel Imprint on or off (default: the app's own)
  --no-provenance    both of those off
  --no-madewith      leave out the design-system record: the design system, version
                     and colourway the file and its credential would carry (default:
                     recorded, as in the app). --_madewith=0 is the same switch
  --theme=<name>     export once, in this theme the design system declares, to
                     --output as given
  --_themes=<json>   the same as a choice per token group, such as {"":"dark"}
  --themes=<a,b|all> export once per theme, each to <stem>-<theme>.<ext> beside
                     --output (needs --output)
  --file=<tokens.json>
                     the design system the page resolves linked colours in, and whose
                     themes --theme and --themes name. Default: as lolly system context
                     (the terminal system, else the content profile's)
  --force            accepted, as on compose and package. run always replaces an
                     existing output

Exit codes:
  0  written
  1  the export failed
  2  usage: an unknown or bare flag, a format it does not export, a --s that names no
     frame, a theme the design system does not declare, --themes without --output,
     or an --output whose folder does not exist
  3  no browser tier here (install one with lolly install-browser)
`;

export const PROJECTS_HELP = `lolly projects: local saved projects shared with the TUI and desktop.

Usage:
  lolly projects list [--query=text] [--json | --null] [--paths]
  lolly projects show <slot> [--json]
  lolly projects export <slot> --output=project.json [--json]
  lolly projects copy <slot> [--label=name] [--json]

Export includes private document state and refuses an existing destination.
--null writes NUL-delimited slot IDs for xargs -0 or fzf --read0; --paths selects
the actual session filenames. Ordinary JSON output keeps its existing shape.
The state directory follows LOLLY_STATE_DIR and the shared device-store resolver.
`;
export const TUI_HELP = `lolly tui: interactive terminal shell.

Usage: lolly tui [--root=/path/to/content] [--screen-reader]

Needs an interactive terminal. Five views use keys 1 through 5. Tools: / search,
b production batch review, u open link, i open saved document or review PDF import.
? opens models, file conversion, learning and compose workflows.
Tool view: ? actions, s save, S save as, x export, y review share, Esc back.
Brand accents follow the active system and document colourway, with contrast adjustment.
--screen-reader uses Ink's accessible renderer and keeps the normal terminal buffer.
For linear or screen-reader workflows use list, describe, projects and --json.
`;
export const REPORTS_HELP = `lolly reports: convert existing check results locally.

Usage: lolly reports <report.json|-> --to=junit|sarif|jsonl [--output=new-file]
  --input-format=jsonl  accept one check envelope per line (also inferred from .jsonl)
  --output=<path>       write a new private file; existing files are refused
  --json                metadata envelope, requires --output

Accepts check, preflight, learning findings and production batch receipts.
Unknown reports refuse; unavailable checks stay explicit. Original check exit codes
are recorded in the input. Conversion success means the report was written.
Nothing is uploaded and no CI job is started.
`;
export const BATCH_HELP = `lolly batch: produce files from CSV/TSV rows.

Usage: lolly batch <rows.csv> --out-dir=./out [options]
  --template=<tool,tool>  print a starter CSV
  --document=<file>      fill a Lolly Design template's fields, one row per file
  --export=<format>      format of every --document or --tool row; a format cell wins
  --theme=<name>         colourway or theme of every row; a row's theme cell is laid over
  --_themes=<json>       the same choice as JSON, one id per theme group
  --dry-run              inspect planned outputs and dependency readiness
  --preflight            check row content without exporting assets
  --jobs=1..8            isolated worker processes
  --keep-going           continue after a row fails
  --journal=<path>       receipt path; default out/.lolly-batch.json
  --resume               reuse successful rows with matching source/output hashes
  --watch                watch the CSV and file inputs; terminal progress only
  --rows=1,3             select original row numbers
  --expect-plan=<id>     require the planId returned by dry run
  --strict               promote warnings to failures
  --json                 one result envelope; incompatible with --watch

The default batch path is sequential. Production controls above opt into journals.
Ctrl-C cancels queued work and workers; completed files remain available for resume.
`;

/** `lolly intent --help`. */
export const INTENT_HELP = `lolly intent: say what a piece has to do; Lolly chooses the tool for each surface,
says why and shows what it could not fill.

Usage:
  lolly intent <intent.json|-> [--json]
  lolly intent <intent.json|-> --render [--out-dir=<dir>] [--no-record-intent]
                                        [--record-prompt] [--c2pa=<off|days>] [--json]

Input:
  A JSON file, or - to read standard input (schemas/visual-intent-v1.schema.json):
    { "version": 1, "purpose": "recognise",
      "surfaces": [{ "id": "a4-landscape" }, { "width": 1200, "height": 628 }],
      "content": { "firstname": "Sam", "awardtopic": "Container Fundamentals" },
      "occasion": "Spring cohort", "language": "de" }
  An agent may pass "prompt" with the user's first words and leave out "purpose". The
  answer is then intent.purpose-needed, with the purposes and tools: nothing here reads
  meaning from a prompt, so the agent chooses a purpose and calls again.

Options:
  --render           make a file for each ready surface through the normal render path,
                     and write the answer beside them as intent-resolution.json. A tool
                     that needs a browser needs the browser tier (lolly install-browser)
  --out-dir=<dir>    where --render writes. Default ./out
  --no-record-intent leave the intent out of each file's Content Credential
  --record-prompt    record the prompt's own words in the credential. Without this it is
                     a fingerprint. Files travel, so leave it off for personal or
                     confidential detail
  --c2pa=<off|days>  the credential's lifetime, or off for none. With no credential the
                     intent is not recorded, and the run says so
  --json             one JSON envelope on standard output; the result is the resolution
                     (schemas/intent-resolution-v1.schema.json) and any files made

What goes in each file:
  Purpose, surface, tool, language, the rules and vocabulary versions and the intent digest,
  as themselves. Occasion, audience, region and the prompt as fingerprints only. Each run
  says what it recorded, read back from the finished file.

Exit codes:
  0 every surface is ready, and made with --render
  1 a render failed
  2 usage: an unknown or bare flag, a missing file, a file that is not JSON
  4 refused: an intent the parser refuses, or a surface that is not ready. The answer says
    which role or surface, and no invented value is ever used
`;

export const FILES_HELP = `lolly files: inspect and convert images, fonts, PDFs and spreadsheets locally.

Usage:
  lolly files schema [--json]
  lolly files inspect <file> [--json]
  lolly files convert <file> --to=<format> --output=<new-file> [options]

Input:
  A local image, font, PDF, CSV, TSV, JSON or XLSX file.

Options:
  --to=<format>         Target format (png, jpg, webp, avif, jxl, tiff, bmp, ico, pdf, woff, ttf, otf, csv, tsv, json, xlsx, pdf-clean, pdf-optimize)
  --output=<path>       New output path (existing files are preserved)
  --max-edge=<px>       Resize longest image edge
  --quality=<1-100>     Encoder quality for lossy image formats
  --target-bytes=<n>    Aim for a maximum output byte size
  --background=<hex>    Matte colour when flattening transparency
  --sheet=<name|index>  Select one worksheet (XLSX)
  --all-sheets          Export every worksheet into a ZIP with manifest.json
  --cells=<values|formulas> Read cached values or formula text
  --delimiter=<char>    CSV/TSV column delimiter
  --encoding=<name>     CSV/TSV text encoding
  --header=<auto|data|none> First-row heading mode
  --json                Emit structured JSON output

Exit codes:
  0  operation succeeded
  1  conversion or read failed
  2  usage error or unsupported option
`;

export const UNPACK_HELP = `lolly unpack: extract text, vector marks, images, fonts and colours from a design file.

Usage:
  lolly unpack <file.pdf|file.ai|file.svg> --out-dir=<dir> [--pages=<range>] [--max-marks=<n>] [--force] [--json]

Input:
  A local PDF, PDF-compatible Illustrator (.ai) or SVG file.

Options:
  --out-dir=<dir>   Directory to write extracted assets and report.json
  --pages=<range>   Page range to inspect (e.g. 1-4,7)
  --max-marks=<n>   Maximum vector marks to extract per run (default 40)
  --force           Allow writing into a non-empty output directory
  --json            Emit the structured JSON report to stdout

Exit codes:
  0  file unpacked
  1  file could not be read or unpacked
  2  usage error
`;

export const VALIDATE_HELP = `lolly validate: verify Content Credentials, embedded metadata, provenance and AI signals.

Usage:
  lolly validate <file...> [--deep] [--metadata] [--rebuild=<session.lolly>] [--require=credential|none] [--trust-anchor=<pem>] [--no-default-anchors] [--json]

Input:
  One or more local files (images, PDFs, audio, video, text or documents).

Options:
  --deep                Run passive pixel watermark/seal checks
  --metadata            Include detailed embedded metadata fields
  --rebuild=<session>   Compare against a saved .lolly session
  --require=<mode>      Fail unless requirement is met (credential or none)
  --trust-anchor=<pem>  Add a PEM trust anchor certificate
  --no-default-anchors  Ignore bundled trust anchors
  --json                Emit structured JSON report

Exit codes:
  0  verification completed and passed requirements
  1  verification or requirement failed
  2  usage error
`;

export const MUSIC_HELP = `lolly music: compose or inspect branded Lolly Sings tracks locally.

Usage:
  lolly music list [--json]
  lolly music <genre|link> [--seed=<n>|--shuffle] [--bars=<n>] [--bpm=<n>] [--transpose=<n>] [--format=wav|m4a] [--out=<file>] [--link] [--json]

Input:
  A genre name from \`lolly music list\` or a shareable Lolly music link.

Options:
  --seed=<n>          Deterministic composition seed
  --shuffle           Pick a random seed
  --bars=<n>          Track length in bars
  --bpm=<n>           Tempo override
  --transpose=<n>     Semitone shift
  --format=<wav|m4a>  Audio output format (rendering requires the web shell)
  --out=<file>        Write rendered audio to this path
  --link              Print the shareable link instead of rendering
  --json              Emit structured JSON output

Exit codes:
  0  succeeded
  1  composition or render failed
  2  usage error
  3  audio rendering unavailable (requires browser tier)
`;

export const REBRAND_HELP = `lolly rebrand: plan, compile and inspect brand-renovation passes over decks and PDFs.

Usage:
  lolly rebrand <plan|compile|inspect|presets> [file|dir] [options]

Input:
  A PowerPoint deck (.pptx), PDF, saved plan JSON or folder of files.

Options:
  --plan-out=<path>     Write the renovation plan JSON to this path
  --plan=<path>         Read an existing renovation plan JSON
  --preset=<name|path>  Use a named or file-based renovation preset
  --out-dir=<dir>       Output directory for compiled files
  --export=<format>     Export format for compiled output
  --slide=<range>       Select specific slides
  --page=<range>        Select specific pages
  --limit=<n>           Stop after processing N items
  --source=<path>       Source reference file
  --jobs=<n>            Concurrent workers for folder runs
  --accept-suggestions  Accept suggested replacements (=all for all)
  --auto-match          Automatically match assets/styles
  --dry-run             Preview planned changes without writing files
  --keep-going          Continue after an individual file fails
  --offline             Disable network fetches
  --force               Overwrite existing outputs
  --resume              Reuse completed outputs from a prior run
  --recursive           Scan input folders recursively
  --ocr                 Read scanned slides with the local OCR model
  --json                Emit structured JSON output

Exit codes:
  0  operation succeeded
  1  renovation or read failed
  2  usage error or unsupported option
`;

export const SPEAK_HELP = `lolly speak: synthesize speech locally on device.

Usage:
  lolly speak "<text>" [--voice=<id>] [--speed=<n>] [--out=<clip.wav>] [--json]

Input:
  Inline text argument or text piped from standard input.

Options:
  --voice=<id>   Voice or blend id (e.g. af_heart or af_heart+bf_lily:0.3)
  --speed=<n>    Playback rate multiplier (default 1)
  --out=<file>   Output WAV file path
  --json         Emit structured JSON metadata

Exit codes:
  0  audio generated
  1  synthesis failed
  2  usage error
  3  speech runtime or model unavailable
`;

/**
 * The verb help for an argv that asks for help, or null for the global usage. `run`
 * has its own help only on a saved session file (`lolly run deck.lolly --help`).
 */
export function verbHelp(args: readonly string[]): string | null {
  const positionals = args.filter((a) => !a.startsWith('-') && a !== 'help');
  const verb = positionals[0];
  if (verb === 'projects') return PROJECTS_HELP;
  if (verb === 'reports') return REPORTS_HELP;
  if (verb === 'tui') return TUI_HELP;
  if (verb === 'batch') return BATCH_HELP;
  if (verb === 'intent') return INTENT_HELP;
  if (verb === 'read') return READ_HELP;
  if (verb === 'check') return CHECK_HELP;
  if (verb === 'package') return PACKAGE_HELP;
  if (verb === 'tool') return TOOL_HELP;
  if (verb === 'measure') return MEASURE_HELP;
  if (verb === 'files') return FILES_HELP;
  if (verb === 'unpack') return UNPACK_HELP;
  if (verb === 'validate') return VALIDATE_HELP;
  if (verb === 'music') return MUSIC_HELP;
  if (verb === 'rebrand') return REBRAND_HELP;
  if (verb === 'speak') return SPEAK_HELP;
  if (verb === 'run' && /\.lolly$/i.test(positionals[1] ?? '')) return SESSION_RUN_HELP;
  return null;
}
