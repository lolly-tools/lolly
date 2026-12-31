#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * lolly CLI - the entry point.
 *
 * The usage text below is the REAL one: USAGE is printed by `lolly --help`, exit codes
 * and all (docs/cli-reference.md lists them too, but a script author reads --help, not the docs).
 *
 * Architectural note: this CLI is URL mode under a different transport. --foo=bar argv
 * pairs become the same input values the web shell would parse from ?foo=bar in the URL
 * hash. The engine doesn't know which path delivered them.
 *
 * TWO RULES this file exists to enforce (plans/73-cli-ga-contract.md section 0):
 *   • stdout carries the payload and nothing else; every diagnostic goes to stderr.
 *   • NOTHING here calls process.exit() after writing to stdout. An exit() right after
 *     a pipe write discards the unflushed remainder - a 638 KB PNG arrived as 65536
 *     bytes that way. The exit code is set on process.exitCode and the process ends
 *     when the event loop drains, which is what flushes the pipe.
 */

import { argv } from 'node:process';
import { readFile } from 'node:fs/promises';
import { BOM_BOOL_FLAGS, BOM_VALUE_FLAGS, INTENT_BOOL_FLAGS, INTENT_VALUE_FLAGS, parseArgs, globalFlags, isOn, resolvePassword, RESERVED_SUBCOMMANDS, isMlSubcommand, REBRAND_VALUE_FLAGS, READ_VALUE_FLAGS, CHECK_VALUE_FLAGS, READ_BOOL_FLAGS, CHECK_BOOL_FLAGS, MEASURE_VALUE_FLAGS, MEASURE_BOOL_FLAGS, COMPOSE_VALUE_FLAGS, COMPOSE_BOOL_FLAGS, refuseUnknownFlags } from '../src/args.ts';
import { EXIT, exitCodeFor, unavailableHere, usageError } from '../src/exit-codes.ts';
import { configureOutput, strictExitCode, note, writeOut, keepConsoleOffStdout } from '../src/output.ts';
import { beginCommand, emitError, jsonRequested, envelopeEmitted } from '../src/envelope.ts';
import { assertContentRoot, needsContentRoot } from '../src/content-root.ts';
import { enableStartupCache } from '../src/startup-cache.ts';

// The compile cache goes on before the engine loads (plans/371, M1.1). The two imports
// below bring in every engine module, so they are loaded on first use: `--version` and
// `--help` need neither, and every other command compiles them through the cache.
enableStartupCache();
const loadEngine = () => import('@lolly/engine');
const loadRun = () => import('../src/run.ts');
/** stdin, read once, for the commands that take a function to call when they want the bytes. */
const readStdin = async (): Promise<Buffer> => (await loadRun()).readStdin();

const USAGE = `lolly - constraint-first asset generation from the terminal.

Usage:
  lolly                                    welcoming start in a TTY; list tools when piped
  lolly demo [--output=./lolly-demo-out]   render 3 starter SVGs + DTCG 2025.10 tokens (no catalog needed)
  lolly guide [topic]                      print a compact offline reference card (max 4 KiB)
  lolly start                              show colour, .lolly/import and explore paths
  lolly system status                      show the active terminal design system
  lolly system init --color=#7c3aed        build and activate a system from one colour
  lolly system import <file>                import .lolly, tokens, Penpot, a .gpl or .ase palette, SVG or
                                           DESIGN.md (--dry-run reads and changes nothing)
  lolly system add <file…>                  retain logos, fonts and other source material
  lolly system export [--output=brand.lolly] export a portable system pack
  lolly system palette [--output=brand.gpl] the colours for GIMP, Inkscape, Krita and LibreOffice
                                           (.gpl), Adobe apps and Affinity (.ase) or Blender (.zip)
  lolly system publish --out=<dir>          write a brand page folder: the page, DESIGN.md,
                                           AGENTS.md, llms.txt, tokens and checks. Lists what
                                           it held back. --origin, --usage-file, --include,
                                           --profile, --file, --no-made-with-link
  lolly system context [--file=tokens.json] the design brief as JSON: tokens, evidence and
                                           rules, plus pairings, type per role, logos per
                                           surface, icons, media, the slide master and
                                           house rules. With no --file and no terminal
                                           system, the content profile's own system
  lolly system check <design-inputs.json>   review colours, type, asset references and the
                                           brand's house rules locally
  lolly system skills                      the brand skills: the brand's own guidance per
                                           discipline, plus the generated baseline
  lolly system skill <name> [--into=<dir>]  print a brand skill, or write it as an Agent
                                           Skills folder (--mode=linked|bundled,
                                           --origin=<url>, --include-licensed)
  lolly system skill coverage <name>        what the skill says against what Lolly checks
  lolly system skill check <folder>         is an exported skill the current revision?
  lolly system voice [<file.txt>|-]        how the brand writes, or what a text could change to
                                           match (--text="…"): exit 5 when it has suggestions
  lolly system list | use <id>              list or switch on-device systems
  lolly system inspect                     inspect token sources, references and choices
  lolly system diff <tokens.json>           compare authored and resolved token changes
  lolly system generate --recipe=<file>     review a portable colour, spacing or type scale
  lolly system sync <file> --base=<file> --revision=<id>  review an upstream update
  lolly reports <report.json|-> --to=junit|sarif|jsonl [--output=new-file]
                                           convert saved check results locally
  lolly list [--q=words] [--limit=1..100]  list or scope tools (explicit spelling)
  lolly describe <tool-id> [--all]         show essential inputs; --all shows every input
  lolly run <tool-id> [--flags]            render
  lolly run <tool-id> <picture…> [--flags] one row per picture in the tool's drop list
                                           (logo-wall); or --<list>-file=<picture>,
                                           --<list>-files=<paths.txt|-> one path a line
  lolly run <tool.lolly> --trust-tool [--export=png] [--output=file]
  lolly tool check <folder|file.lolly> [--out-dir=<dir>] [--json]
                                           check a tool you wrote: its manifest, template
                                           and hooks, then a render at its defaults and
                                           at each example; every finding has a code, a
                                           file, a line and a fix
  lolly tool pack <folder> [--output=<file.lolly>] [--made-by=<name>] [--force]
                                           write the tool as one .lolly a person opens
                                           in Lolly
  lolly run <session.lolly> [--export=pptx|pdf|png|svg|jpg|webp] [--output=file] [--s=<artboard>]
                                           export a saved Design session with the
                                           app's own exporter (needs the browser tier)
                        [--themes=<a,b|all>]
                                           one export per theme, to <stem>-<theme>.<ext>
                                           beside --output
                        [--theme=<name>]   one export in that theme, to --output as given
                        [--file=<tokens.json>]
                                           the design system its links resolve in
                                           (default: as system context)
                                           lolly run <session.lolly> --help for more
  lolly run design --document=<design.json|-> [--export=png] [--output=file]
                   [--field.<id>=value] [--fields=row.json] [--rows=rows.csv]
                                           render a Design document; its authoring
                                           keys ($in, $style, $stack and the rest) are
                                           lowered to stored layers first
                        [--file=<tokens.json>]
                                           the design system it is lowered, resolved
                                           and exported in
  lolly compile <tool-id> [--inputs=x.json] compile a hydrated document (JSON)
  lolly schema <tool-id|design.json>        print its typed input JSON Schema
  lolly inspect|measure <document.json>     inspect without rasterising
  lolly measure --text=<text|-> --width=<px> [--height=<px>]
                                           where a text layer's lines break and how
                                           tall it is, before it is drawn
                        [--font] [--weight] [--size] [--line-height] [--pad]
                        [--tracking] [--italic] [--valign] [--style=<id>]
                        [--artboard-width=<px>]
                                           the layer's fields; absent ones take the
                                           renderer's defaults, or the style's, sized
                                           for an artboard 1920 px wide by default
  lolly measure <design.json|.lolly> --text-layers [--layer=<id>]
                                           every plain text layer, with its own fields
  lolly prepare <file…>                   inspect and prepare private files locally
  lolly adobe <operation> <file>          PSD preservation, IDML, photo preset or
                                           timeline inspection; adobe --help for details
  lolly dxf <drawing.dxf> [--output=.svg|.json] [--layers=A,B]
                                           read an AutoCAD DXF floor plan or drawing on this
                                           device; dxf --help for details
  lolly import <template.json> [--output=.json] [--mapping=.json]
                                           a Bannerbear V5 template as a Design document;
                                           import --help for details
  lolly affinity <file.af|.afdesign|.afphoto|.afpub> [--preview=.png] [--output=.json]
                                           read a native Affinity file on this device;
                                           affinity --help for details
  lolly inspect <file> --forensic          inspect located AI clues and coverage
  lolly diff <a.json> <b.json>              semantic document diff
  lolly optimize <document.json>            run named immutable stages
  lolly package <document.json> [--output]  write a portable .lolly package
  lolly package <design.json|-> --output=<file.lolly> [--asset=KEY=PATH]… [--asset-dir]
                [--source] [--label] [--theme] [--file] [--force] [--allow-missing-media]
                                           a Design document as a .lolly the app
                                           reopens, pictures and name included
  lolly validate <document.json> --document validate a compiled document (or a
                           tool id with --inputs=x.json) through the document API
  lolly rebrand plan <deck|dir>…           read, census and first-pass a deck (.pptx,
                                           .pdf or Photoshop .psd): writes
                                           <name>.plan.json and <name>.plan.report.json
                        [--plan-out=<file|dir>]
                                           where the plan goes (a directory for several)
                        [--preset=<id|preset.json>]
                                           a renovation preset that shapes the first pass
  lolly rebrand compile <deck|dir>…        compile into a Design document: <name>.lolly
                                           and <name>.report.json in --out-dir (needed
                                           for several decks; default beside the deck)
                        [--out-dir=<dir>]  where the outputs go
                        [--plan=<file|dir>]
                                           the plan to compile; refused when it was made
                                           for other bytes or another design system
                        [--export=pptx]    also write <name>.rebranded.pptx
                        [--preset=<id|preset.json>]
                                           a renovation preset for the first pass
                        [--accept-suggestions]
                                           answer the unreviewed rows (=all also answers
                                           the rows that need attention); the report names
                                           them and <name>.answered.plan.json holds the plan
                                           Exit 5: every deck compiled, some need review
                        plan and compile:
                        [--auto-match[=clear|likely|all]]
                                           set each slide's layout from the structure
                                           it reads as (a bare flag means all); never a
                                           slide set by a person or a preset. Each file
                                           in the envelope counts autoMatched per band
                        [--dry-run]        run every stage and write nothing
                        [--force]          replace outputs (never the source deck)
                        [--keep-going]     record a failed deck and go on to the next
                        [--ocr]            read the text in slides that are pictures of
                                           slides, when the text recognition model is
                                           already on this machine (never downloads);
                                           also on inspect. A PDF beside a .pptx of the
                                           same name is left out of a folder run
                        [--recursive]      a folder's subfolders too, mirrored in the output
                        [--jobs=<n>]       run n decks at once (default 1, at most 8)
                        [--resume]         run only the decks the run record in the output
                                           folder says still need work
                                           A folder or several decks keep that record,
                                           .lolly-rebrand-run.json, beside the outputs
  lolly rebrand inspect <plan.json|deck>
                                           summary, review queue and slide states
                        [--slide=<n>]      one slide's objects (--page=<n> --limit=<n>)
                        [--source=<deck>]
                                           the deck a plan was made from
                        [--preset=<id|preset.json>]
                                           shapes the first pass of a deck
  lolly rebrand presets                    list the renovation presets that resolve: the
                                           design system's, then rebrand-presets.json in
                                           the state directory (LOLLY_STATE_DIR)
                                           Every stage reads the content profile's design
                                           system (LOLLY_PROFILE) and never the network;
                                           --offline is accepted and changes nothing
  lolly read <deck|-> [--json]             what a deck says, slide by slide (.pptx, .pdf
                                           or .psd): text in reading order with its role,
                                           speaker notes, pictures, tables and charts
                        [--media=<dir>]    write each picture once, as <sha256>.<ext>;
                                           other bytes under that name refuse (exit 4)
                        [--thumbnails]     also draw each slide there as a PNG
                        [--force]          replace those files instead
                        [--ocr]            read the text of pages that are pictures,
                                           with the text recognition model on this machine
                        [--extract]        blocks in reading order instead: text with
                                           where its words came from, tables, pictures
                        [--pages=<range>]  only these pages, such as 1-3,7 (with --extract)
                        [--max-chars=N]    stop at N characters and name the block to
                                           continue from (with --extract)
                        [--from=<block>]   continue from that block (with --extract)
                        [--markdown]       write the extract as Markdown
  lolly check <file|-> [--json]            every check for a Design document (.json), a
                                           .lolly or an export (.pdf, .pptx, .png, .jpg,
                                           .webp, .svg), in one findings list: structure,
                                           render, brand, Verify and fidelity
                        [--source=<deck|inventory.json>]
                                           also check that the source deck's text and
                                           notes are carried over
                        [--edits=<edits.json>]
                                           wording changed on purpose: those findings
                                           stay, marked excepted (needs --source)
                        [--file=<tokens.json>] [--theme=<name>]
                                           the design system for the brand checks
                                           (default: as system context)
                        [--themes=<a,b|all>]
                                           check in each theme: linked colours resolve
                                           per theme, findings say which
                        [--size=<w>x<h> | --sizes=<size set>]
                                           the sizes a responsive document is staged
                                           and checked at (default: its own size)
                        [--browser=auto|off|require]
                                           the render family needs a browser; require
                                           exits 3 without one
                        [--page-cap=N]     artboards or pages Verify reads (1 to 100)
                        [--ocr]            let Verify read text in pictures
                                           Exit 0 clean, 5 to review, 4 an error finding
                                           (or any warning under --strict)
  lolly intent <intent.json|-> [--json]    say what a piece has to do; Lolly chooses the tool
                                           for each surface, says why and lists what is missing
  lolly intent <file> --render [--out-dir] make the files as well
                        [--no-record-intent] record nothing about the intent in the files
                        [--record-prompt]  record the prompt's own words, not a fingerprint
  lolly bom preview <bom.json|-> [--rows=<file>] [--diff-rows=<file>] [--out-dir=<dir>] [--json]
                                           expand a Campaign Bill of Materials and check schedule windows
  lolly bom ics <bom.json|-> [--rows=<file>] [--output=<file.ics>]
                                           write an RFC-5545 calendar feed for scheduled deliverables
  lolly bom run <bom.json|-> [--rows=<file>] --out-dir=<dir> [--changed-only] [--keep-going] [--writeback]
                                           render upstream ingredients, deliverables and packet.json sidecars
  lolly compose <spec.json|-> [--json]     slides laid out from the slide master's
                                           archetypes, as a Design document for
                                           package, check and run design --document
                        [--inventory=<inventory.json>|--source=<deck>]
                                           the source text that from references copy
                        [--size=1920x1080] [--theme=light|dark]
                                           the artboard size; dark picks dark twins
                        [--themes=light,dark]
                                           the themes the document is for: logo
                                           furniture follows the surface in each
                        [--file=<tokens.json>] [--master=<masters.json>]
                                           the design system and the master (default:
                                           the system's catalog master, else neutral)
                        [--fit=report|shrink]
                                           shrink steps a clipping slot down to the
                                           master's smallest size for its role
                        [--output=<design.json>] [--edits-out=<edits.json>] [--force]
                                           the source wording changed, for check --edits
  lolly compose --list [--json]            the master's archetypes and their slots
  lolly compose --suggest --source=<deck>  a first spec for a deck [--output=<spec.json>]
  lolly compose --help                     the spec's keys, slot values and notes
  lolly <tool-id> [--flags]                sugar for run (or describe, with no flags)
  lolly <https://lolly.tools/#/tool/…>     run a pasted link; later --flags override it

Subcommands:
  lolly unpack <file> --out-dir=<dir> [--pages=4-6,9] [--max-marks=40] [--json] [--force]
  kit add <page or folder> | list | show <id> [--out-dir=guests]
  lolly assets [query] [--type=raster]     list catalog asset ids usable as asset inputs
  lolly assets <folder> [query]            list a folder's photos, 3D files, fonts and media with their facts
        [--sort=name|taken|modified|size] [--type=model] [--duplicates] [--json]
  lolly batch <rows.csv> [--out-dir=./out] render one file per CSV row (--keep-going)
  lolly preflight <tool-id|url> [--json]   count and check an export without rendering it
                           add --rate-card=<f.json> to cost the counts against your
                           printer's own rates (--run-length=N feeds perUnit lines;
                           --use-expired-rates opts in past the card's validUntil)
                        [--strict]         (exit 4 when a check says no; 2 if it could
                                            not run. Report goes to stdout - redirect it)
  lolly smoke [--only=a,b] [--format=svg]  render every catalog tool at defaults (CI gate)
  lolly icons <icon.svg>… --name --license build a hicolor icon RPM (offline, reproducible)
                        [--id --symbolic --output]
  lolly pack --type=font <font.ttf>…       build a font RPM (fc-cache scriptlet, /usr/share/fonts)
                        --name --license [--foundry --output]
  lolly validate <file…> [--json] [--deep] check Content Credentials (--deep adds the
                                           neural pixel-watermark scan; needs a browser)
                        [--metadata]       …and report what else is in the file: embedded
                                           metadata, PDF structure, and text present in
                                           the file but not visible on the page
                        [--rebuild=<session.lolly>]   the reproducibility receipt: render
                                           the session again here and report IDENTICAL
                                           (exit 0) or DIFFERENT (exit 1) with why.
                                           svg/emf/eps/dxf/csv only - raster and PDF
                                           bytes depend on the browser engine
                        [--trust-anchor=<root.pem>]   pin a CA root (repeatable)
                        [--no-default-anchors]        …and trust ONLY what you pinned:
                                           drops the Lolly CA root and the vendored
                                           C2PA list. With nothing pinned, nothing is
                                           trusted - the bare-trust check
  lolly install-browser [--with-deps]      one-time Chromium download for the full render
                                           tier (also needs \`pnpm run build:web\`)
  lolly app [--dir=<web app>] [--port=47474]
                                           open Lolly as an app window in your installed
                                           Chrome, Chromium, Edge or Brave, served from
                                           this machine; app --help for details
  lolly models ls                          which on-device model files are here
  lolly models fetch <family> [--yes]      download one model family (prints the size
                                           first and asks; --yes answers in advance).
                                           kokoro, whisper, upscale, matte, ocr,
                                           ai-detect, reword - depth has no published
                                           model yet and refuses instead
  lolly speak "<text>" [--out=clip.wav]    on-device text to speech, WAV out
                        [--voice=bf_lily] [--speed=1] [--json for word timings]
  lolly transcribe <clip.wav> [--json]     on-device speech to text, with word timings
                        [--lang=en]        (WAV only here: Node has no mp3/aac codec)
  lolly moments <clip.wav|words.json>      the passages of a recording to share, best
                        [--limit=8]        first, each with its exact words and times.
                        [--csv] [--json]   --csv writes Quote rows for lolly batch; a
                                           .json file is lolly transcribe --json output
  lolly mix <state|plan.json>              a design timeline's soundtrack, mixed with no
                        [--out=mix.wav]    browser (WAV/ZzFXM sources; --normalize=-16)
  lolly music list                         the music generator's genres
  lolly music <genre|link> [--out=x.wav]   a music generator tune as a file, rendered by
                        [--seed=N] [--shuffle] [--bars=N] [--bpm=N] [--transpose=N]
                        [--format=wav|m4a] the web shell (WAV by default; --link prints
                                           the tune's link and renders nothing)
  lolly upscale <image> [--scale=2|4]      on-device AI enlargement, PNG out
                        [--model=<id>] [--max-edge=N] [--out=big.png] [--models to list]
  lolly matte <image> [--out=cut.png]      on-device background removal (alpha cutout);
                      [--edges=as-drawn]   edges follow the photo unless as-drawn
                        [--model=u2netp|modnet] [--max-edge=N] [--models to list]
  lolly ocr <image> [--json]               on-device text recognition; the text is stdout
                        [--single-line] [--min-confidence=0.5] [--models to list]
  lolly detect-ai "<text>" [--json]        on-device AI-text ESTIMATE, never a verdict
                        [--in=<file.txt>]  (refuses under 50 words or non-Latin script)
  lolly reword "<sentence>" [--json]       on-device rewrite, shorter and plainer, gated
                        [--style=plain] [--samples=3] [--in=<file.txt>]
  lolly depth <image> [--out=depth.png]    on-device depth map, greyscale, white nearest
                        [--max-edge=N]     (no model published yet: refuses by name)
  lolly look <file|-> [--region=x,y,w,h]    draw a picture or one region of it with a
                      [--grid=N|0] [--output] labelled grid in its own coordinates (PNG)
  lolly sample <file|-> --points=x,y;x,y    colours at points, each named by the nearest
                      [--radius=2]         design-system colour
  lolly trace <file|-> [--region=x,y,w,h]   edges as lines in its own coordinates (JSON);
                      [--design-layers]    --design-layers adds Design path layers
  lolly completion bash|zsh|fish           print a shell-completion script to stdout
  lolly projects list|show|export|copy      local saved projects and private JSON exports
  lolly tui [--root=/path/to/content]       start the interactive terminal shell (needs a
                                           real terminal; same engine, same bytes)

Global flags (valid on every command):
  --json                   one JSON envelope on stdout instead of human text, on list,
                           describe, assets, validate, smoke, batch, preflight, models,
                           speak, transcribe, moments, ocr, detect-ai, reword,
                           rebrand, read, check, compose, look (with --output),
                           sample and trace. NOT on a render: there, stdout carries
                           the exported bytes.
  --quiet                  suppress non-error stderr (progress, notes, warnings)
  --verbose                diagnostics + stack traces (DEBUG=1 is an alias)
  --strict                 promote warnings to failures (exit 2 usage, 4 gate)
  -h, --help  ·  -v, --version

Export options:
  --output=<path>          write here (\`-\` = stdout; the extension can pick the format)
  --export=<fmt>           format: svg, png, jpg, webp, pdf, emf, eps, dxf, json, csv, …
                           (jpg and jpeg are one format; either spelling works on any
                           tool, whichever one its manifest happens to declare)
  --filename=<name>        name the output file in the working directory (no --output)
  --themes=<a,b|all>       one export per theme of the design system, written to
                           <stem>-<theme>.<ext> beside --output (needs --output)
  --width= --height=       size, in --unit= (px default, or mm/cm/in/pt) at --dpi= (300)
  --text=outline|live      vector text as paths or editable text. svg defaults to
                           outline; emf defaults to live (editable in Office/Slides)
  --missing-font=fail|fallback
                           what a named font family with no font file does. fail (the
                           default) writes nothing and gives the family; fallback draws
                           the lines in another face and warns with the family
  --input.<id>=<value>     set a tool input whose name collides with a reserved flag
  --html-fallback          OPT IN: if the requested format cannot be produced here, write
                           HTML under a .html name instead of failing. Off by default - 
                           without it a format that cannot be produced is an error, never
                           a different file under the name you asked for.
  --allow-browser-free     OPT IN: draw a PNG, BMP, JPEG XL, EXR or HDR without a browser
                           where the browser-free route refused it only because it may
                           differ from the app's. Warns, and records the acceptance in the
                           credential. Never for a picture that would be wrong (a WebP left
                           blank, a missing DRAFT mark, a paged document, canvas pixels).
                           \`lolly tui --allow-browser-free\` is the same choice in the TUI
  --bleed=3mm --marks=crop,reg,bars        print prep (routes through the full render tier)
  --press-profile=fogra39  CMYK press condition for pdf-cmyk / cmyk-tiff. \`--profile=\`
                           is its alias, matching URL mode's reserved \`profile\` param.
  --spots=process          print every spot ink with the four process inks in a CMYK
                           export (finishes keep their plates). Off by default; the
                           same choice as \`_spots=process\` in a link.
  --finish=foil:dark:50    add a finish plate to a Print PDF (pdf-cmyk), worked out from the
                           artwork: <kind>[:<from>[:<threshold>[:<hex>]]]. Kinds: foil, spot-uv,
                           emboss, deboss, soft-touch. From: whole, light, dark, colour. The
                           same choice as \`_finish=\` in a link. A tool with an input of its
                           own called finish takes the plate as \`--_finish=\`.
  --jobs=<1..8>           isolated production batch workers
  --journal=<file>        production batch receipts; --resume reuses verified outputs
  --dry-run               plan a batch without writing files
  --watch                 rebuild a batch when its CSV/file inputs change
  --inputs=<file|->       read input values from JSON; explicit flags win
  --include-personal      include reviewed personal fields in --share links
  --user-profile=<f.json>  pre-fill bindToProfile inputs from a user-profile JSON file
  --rate-card=<f.json>     load + validate a printer's rate card and confirm it (a bad
                           card warns and continues; no prices are computed)
  --c2pa[=7|30|90|365]     stamp Content Credentials. ON BY DEFAULT, like the app
                           (--c2pa=off opts out; =N sets the certificate lifetime)
  --imprint                embed the Lolly pixel watermark (raster). ON BY DEFAULT
                           for the formats that can carry it (--imprint=0 opts out)
  --no-provenance          one word for a bare render: no credential, no imprint,
                           no durable mark. THE deterministic-bytes switch - both
                           marks embed a fresh timestamp, so a default render is
                           not byte-identical run to run
  --no-madewith            leave out the design-system record: the design system,
                           version and colourway the metadata and credential name,
                           and the colourway in the description. ON BY DEFAULT,
                           like the app (--_madewith=0 is the same switch)
  --sign-key=<key.pem>     sign the credential with an enrolled identity instead of an
  --sign-cert=<chain.pem>  anonymous on-device key: a P-256 PKCS#8 key file plus its
                           certificate chain, LEAF FIRST. Both are PATHS - no flag ever
                           takes key material, because argv is visible in \`ps\`. An
                           encrypted key takes its passphrase from
                           $LOLLY_SIGN_KEY_PASSWORD, or a prompt on a terminal.
                           ($LOLLY_SIGN_KEY/$LOLLY_SIGN_CERT are the same two paths;
                           $LOLLY_SIGN_KEY_PEM/$LOLLY_SIGN_CERT_PEM carry the PEM text
                           itself, for CI secret stores with no filesystem.)
                           See /info/build/cli-signing.html
  --durable=1              embed the durable Content Credential (neural TrustMark).
                           Off by default (a neural encode, and a model download)
  --password=<pw>          open password for a pdf or zip, read back before the file is
                           written; any other format exits 4 (visible in \`ps\`; see --password-stdin)
  --password-stdin         read the password from stdin instead of argv
  --depth=8|16|float       requested bits per channel; --hdr=1 for the float view transform
  --fps=<n> --seconds=<s>  video clip controls (mp4/webm/gif/apng): frame rate and length;
  --wait=<s> --codec=<c>   settle time before frame one, codec h264|hevc|vp9|av1,
  --vq=smaller|balanced|best   and quality - the export panel's fields, as URL params
  --lang=<xx>              use a tool's manifest translation sidecar
  --emoji=<id@version>     draw emoji from this installed set (\`none\` clears a choice)
  --emojifx=<treatment>    the set's brand treatment: original, influence:<bps>, snap,
                           mono or duotone, with an optional ,unprotected
  --emojistyle=<json>      an exact emoji style snapshot, as a share link carries it;
                           it wins over --emoji and --emojifx
  --designv=<slug|latest>  the design-system version to render against: a published
                           version's slug, or \`latest\` for the edit head. Beats a
                           tool's own pin; a slug this catalog does not ship falls
                           through to the pin, then the head, and reports which one applied
  --verify                 for a file utility: print a per-file line when no check failed
  --rights=private         state that this render is not being delivered to anyone, so a
                           condition that applies on sharing does not apply and no
                           delivery claim is recorded. There is no flag for ignoring a
                           licence condition: a render whose sources still need a
                           decision prints them and exits 4
  --export-report=<path>   after writing, compare what this run asked for with what the
                           file holds (format, size, pages, length, alpha, colour, HDR,
                           credential presence, encryption, fonts) and write the report
                           as JSON; \`-\` writes it to stderr. Each difference warns, so
                           --strict exits 4 when the file is not what was asked for.
                           Refused for on-device transforms, which request nothing

Link options:
  --z=<token>              a packed share link's state
  --zx=<token>             a PASSWORD-PROTECTED share link's state; needs
  --link-password=<pw>     …this. A missing or wrong password is an error, never a
                           silent render of the tool's defaults.
  --share / --link         print a shareable lolly.tools link instead of rendering

Exit codes:
  0  OK                the requested thing was produced
  1  FAILED            it was possible, it ran, it failed
  2  USAGE             wrong invocation: unknown tool/format/flag, unreadable path
  3  UNAVAILABLE_HERE  impossible in THIS installation (no browser, no capability) - 
                       the retry-on-another-runner code
  4  REFUSED           a protective check said no (--verify, format mismatch, forged
                       credential; check: an error finding; package: a picture with
                       no bytes; compose: a spec it refuses; package and compose: an
                       output that exists without --force)
  5  NOT_FOUND         a legitimate negative answer (validate: no credential present;
                       rebrand compile: every deck compiled, some need review;
                       check: findings to review, none of them errors)
  6  AUTH              missing or wrong password
  70 INTERNAL          unclassified exception: a bug in Lolly

Examples:
  lolly qr-code --url=https://suse.com --output=qr.svg
  lolly run qr-code --url=https://suse.com --export=png > qr.png
  lolly redact --source=./f.pdf --bars=1,40,60,200,24 --output=./out.pdf --verify
`;

const args = argv.slice(2);
// Rule 1 of section 5.3, enforced before any command runs: stdout is the payload. A tool hook
// calling console.log would otherwise write into the middle of an exported PNG.
keepConsoleOffStdout();
// A downstream reader that closes early (`lolly list | head -1`) makes the next write to
// stdout raise EPIPE. Nothing subscribed to the stream's 'error' event, so that surfaced
// as Node's raw "Unhandled 'error' event" stack trace and exit 1 - which under
// `set -o pipefail` fails the whole pipeline for an ordinary `| head`. A closed pipe is
// not a failure of this run: it ends quietly, keeping whatever exit code the work had.
// Swallowed rather than exited on, because section 0/B3 forbids process.exit() around stdout - 
// the event loop drains and the process ends with the code the work already set. Every
// other stdout error still reaches the caller through writeOut's rejected promise.
process.stdout.on('error', (err: NodeJS.ErrnoException) => {
  if (err?.code !== 'EPIPE') throw err;
});
// section 5.2 says a `--json` run puts a complete envelope on stdout on EVERY path. The parse
// below can itself throw (a bare value-flag is exit 2), and `beginCommand` had not run
// yet, so `lolly validate f.png --json --require > r.json` left a zero-byte file and an
// agent reading stdout got EOF - the exact failure the envelope was written to remove.
// A raw argv scan is enough: `--json` has one spelling and no bare-value trap. The
// command name is re-set accurately by main() once the parse succeeds; this pre-set is
// only the fallback for a failure that happens before that.
const RAW_VERBS = new Set(['intent', 'bom', 'prepare', 'files', 'demo', 'start', 'system', 'kit', 'unpack', 'list', 'describe', 'run', 'compile', 'schema', 'inspect', 'diff', 'measure', 'optimize', 'package', 'validate', 'preflight', 'install-browser', 'assets', 'batch', 'smoke', 'models', 'speak', 'transcribe', 'moments', 'mix', 'music', 'upscale', 'matte', 'ocr', 'detect-ai', 'reword', 'depth', 'icons', 'pack', 'reports', 'projects', 'tui', 'rebrand', 'look', 'sample', 'trace', 'read', 'check', 'compose', 'tool', 'app']);
const rawFirst = args.find(a => !a.startsWith('-'));
beginCommand(
  RAW_VERBS.has(rawFirst ?? '') ? rawFirst! : 'lolly',
  args.some(a => a === '--json' || /^--json=(?!0$|false$|off$|no$)/i.test(a)),
);
// The stderr writer the error printer uses, captured BEFORE --quiet can replace it: a
// quiet run still prints errors, and it must not print them into a sink.
const writeErr = process.stderr.write.bind(process.stderr);
try {
  // A Node older than the Brotli fix for CVE-2026-111497 on its line is refused before any
  // work, --version and --help included: exit 3 (not possible in this installation), the
  // message on stderr, and under --json the failure envelope on stdout.
  const { unsupportedNodeMessage } = await import('@lolly-tools/node-shell/node-patch-level');
  const nodeRefusal = unsupportedNodeMessage(process.versions.node);
  if (nodeRefusal) throw unavailableHere(nodeRefusal, 'NODE_UNSUPPORTED');

  // --help / -h / --version / -v are recognised ANYWHERE in argv, before anything treats
  // the token as a tool id (`lolly --help` used to print "Tool not found: --help").
  if (args.some(a => a === '--help' || a === '-h' || a === 'help')) {
    if (rawFirst === 'dxf') { const { DXF_HELP } = await import('../src/dxf.ts'); await writeOut(DXF_HELP); }
    else if (rawFirst === 'import') { const { IMPORT_HELP } = await import('../src/import-design.ts'); await writeOut(IMPORT_HELP); }
    else if (rawFirst === 'affinity') { const { AFFINITY_HELP } = await import('../src/affinity.ts'); await writeOut(AFFINITY_HELP); }
    else if (rawFirst === 'adobe') { const { ADOBE_HELP } = await import('../src/adobe.ts'); await writeOut(ADOBE_HELP); }
    else if (rawFirst === 'prepare') { const { prepareCli } = await import('../src/prepare.ts'); await prepareCli([], { help: '1' }); }
    else if (rawFirst === 'compose') { const { COMPOSE_HELP } = await import('../src/compose.ts'); await writeOut(COMPOSE_HELP); }
    else if (rawFirst === 'app') { const { APP_HELP } = await import('../src/app.ts'); await writeOut(APP_HELP); }
    else {
      // read, check, package, measure and run on a session file have help of their own.
      const { verbHelp } = await import('../src/verb-help.ts');
      await writeOut(verbHelp(args) ?? USAGE);
    }
  } else if (args.some(a => a === '--version' || a === '-v')) {
    // The version module alone: the whole engine is not needed to print one string.
    const { ENGINE_VERSION } = await import('../../../engine/src/version.ts');
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    await writeOut(`lolly ${pkg.version} (engine ${ENGINE_VERSION})\n`);
  } else {
    await main();
  }
  // --strict turns this run's warnings into a failure AFTER the work is reported, so the
  // operator still sees what was wrong rather than a bare exit code.
  const promoted = strictExitCode();
  if (promoted && !process.exitCode) process.exitCode = promoted;
} catch (e) {
  const err = e as { message?: string; validationErrors?: Array<{ path: string; message: string }>; stack?: string };
  writeErr(`Error: ${err.message}\n`);
  if (err.validationErrors?.length) {
    for (const ve of err.validationErrors) writeErr(`  ${ve.path}: ${ve.message}\n`);
  }
  if (process.env.DEBUG) writeErr((err.stack as string) + '\n');
  process.exitCode = exitCodeFor(e);
  // --json covers the FAILURE path (contract section 5.2). Without this, `lolly validate
  // /nope.png --json > r.json` left a zero-byte file and an agent reading stdout got
  // EOF; now stdout carries a complete envelope on every path. `envelopeEmitted` guards
  // the case where the command already wrote its own document and then threw.
  if (jsonRequested() && !envelopeEmitted()) {
    try { await emitError(e); } catch { /* the exit code still tells the truth */ }
  }
}

async function main(): Promise<void> {
  if (args.length === 0) {
    if (process.stdin.isTTY && process.stdout.isTTY) {
      beginCommand('start', false);
      const { startCli } = await import('../src/system.ts');
      await startCli();
    } else {
      beginCommand('list', false);
      assertContentRoot();
      await (await loadRun()).listToolsCli();
    }
    return;
  }

  // ONE parse for the whole command line: `--` ends option parsing, value-taking flags
  // reject their bare form, and --trust-anchor accumulates.
  const { flags, repeated, positionals } = parseArgs(args);
  const g = globalFlags(flags);
  configureOutput({ quiet: g.quiet, strict: g.strict });
  if (g.verbose) process.env.DEBUG ??= '1';
  // --quiet means everything except errors stops writing to stderr. Enforced at the
  // stream, not per call site, because the render tiers this shell drives (raster.ts,
  // webshell-render.ts, the tools' own console) all write there too.
  if (g.quiet) process.stderr.write = (() => true) as typeof process.stderr.write;

  const cmd = positionals[0];
  // Which command this is, and whether stdout must carry the section 5.2 envelope. Recorded
  // before any work, so the top-level catch can name the command in a failure envelope
  // even when the throw happened before the command function was reached. A bare tool
  // id reports as `describe`/`run` - the verb it is sugar for - not as its own name.
  const VERBS = new Set(['import', 'intent', 'bom', 'learning', 'prepare', 'files', 'demo', 'start', 'system', 'kit', 'unpack', 'list', 'describe', 'run', 'compile', 'schema', 'inspect', 'diff', 'measure', 'optimize', 'package', 'validate', 'preflight', 'install-browser', 'assets', 'batch', 'smoke', 'models', 'speak', 'transcribe', 'moments', 'mix', 'music', 'upscale', 'matte', 'ocr', 'detect-ai', 'reword', 'depth', 'icons', 'pack', 'completion', 'reports', 'projects', 'tui', 'rebrand', 'look', 'sample', 'trace', 'read', 'check', 'compose', 'tool', 'app']);
  beginCommand(cmd === 'adobe' || cmd === 'affinity' || cmd === 'dxf' || VERBS.has(cmd ?? '') ? cmd! : 'run', g.json);

  // Content-free binary (plans/131): the published CLI ships no tools and no catalog.
  // A command that needs them says so here, once, with the routes to a root - instead
  // of an ENOENT on catalog/tools/index.json from somewhere deep in the render path.
  if (needsContentRoot(cmd)) assertContentRoot();

  // ── explicit verbs ────────────────────────────────────────────────────────
  if (cmd === 'unpack') {
    const { unpackCli } = await import('../src/unpack.ts');
    await unpackCli(positionals.slice(1), flags, g.json);
    return;
  }
  if (cmd === 'kit') {
    const { kitCli } = await import('../src/kit.ts');
    await kitCli(positionals.slice(1), flags, g.json);
    return;
  }
  if (cmd === 'import') {
    const { importCli } = await import('../src/import-design.ts'); await importCli(positionals.slice(1), flags, g.json); return;
  }
  if (cmd === 'affinity') {
    const { affinityCli } = await import('../src/affinity.ts'); await affinityCli(positionals.slice(1), flags, g.json); return;
  }
  if (cmd === 'dxf') {
    const { dxfCli } = await import('../src/dxf.ts'); await dxfCli(positionals.slice(1), flags, g.json); return;
  }
  if (cmd === 'adobe') {
    const { adobeCli } = await import('../src/adobe.ts'); await adobeCli(positionals.slice(1), flags); return;
  }
  // `list` / `describe` / `run` exist because the first positional is an open namespace
  // shared with tool ids: a brand pack shipping a tool called `batch` would otherwise be
  // permanently unreachable. The verbs can never be shadowed.
  if (cmd === 'inspect' && flags.motion && !flags.production) {
    const { inspectMotionBytes } = await import('@lolly-tools/node-shell/motion-inspect');
    if (!positionals[1]) throw usageError('inspect --motion requires a delivered media file.');
    const report = await inspectMotionBytes(new Uint8Array(await readFile(positionals[1])));
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return;
  }
  if (cmd === 'reports') {
    const { reportsCli } = await import('../src/reports.ts');
    await reportsCli(positionals.slice(1), flags, g.json);
    return;
  }
  if (cmd === 'learning') {
    const { learningCli } = await import('../src/learning.ts');
    await learningCli(positionals.slice(1), flags, g.json);
    return;
  }
  if (cmd === 'files') {
    if (args.some(arg => /^--(?:to|max-edge|quality|target-bytes|background|sheet|cells|delimiter|encoding|header)$/.test(arg))) throw usageError('File operation options need explicit values: --to=jpeg --quality=0.92 --max-edge=1920 --sheet=Budget.');
    const { filesCli } = await import('../src/files.ts');
    await filesCli(positionals.slice(1), flags, g.json);
    return;
  }

  // `rebrand`: renovate a deck in three explicit stages (plan 274 section 2.3). Every
  // flag in REBRAND_VALUE_FLAGS is checked for a bare form here, the way `files` checks
  // its own, because a bare `--plan` parsing to "1" would read a plan file literally
  // named "1" and a bare `--out-dir` would write into a folder called "1".
  if (cmd === 'rebrand') {
    const valueFlags = new Set<string>(REBRAND_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    const { rebrandCli } = await import('../src/rebrand.ts');
    process.exitCode = await rebrandCli(positionals.slice(1), flags, g.json);
    return;
  }

  // `read`: what a deck says, slide by slide, as one JSON inventory (plan 291 W2). A bare
  // `--media` is refused here the way rebrand refuses its value flags.
  if (cmd === 'read') {
    const valueFlags = new Set<string>(READ_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    // An empty `--media=` (an unset `$DIR`) is refused as the bare form is, never read as absent.
    const empty = READ_VALUE_FLAGS.find(flag => flags[flag] === '');
    if (empty) throw usageError(`--${empty} needs a value: write --${empty}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('read', flags, [...READ_VALUE_FLAGS, ...READ_BOOL_FLAGS]);
    const { readCli } = await import('../src/read.ts');
    process.exitCode = await readCli(positionals.slice(1), {
      json: g.json, ...(flags.media !== undefined ? { media: flags.media } : {}), force: isOn(flags.force), thumbnails: isOn(flags.thumbnails),
      extract: isOn(flags.extract), markdown: isOn(flags.markdown), ocr: isOn(flags.ocr),
      ...(flags.pages !== undefined ? { pages: flags.pages } : {}),
      ...(flags['max-chars'] !== undefined ? { maxChars: flags['max-chars'] } : {}),
      ...(flags.from !== undefined ? { from: flags.from } : {}),
    });
    return;
  }

  // `check`: structure, render, brand, Verify and fidelity in one findings list (plan 291
  // W1). Its value flags are refused bare here, as read's and rebrand's are, and empty
  // (`--source=` from an unset variable), and a flag it does not take is refused by name.
  if (cmd === 'check') {
    const valueFlags = new Set<string>(CHECK_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    const empty = CHECK_VALUE_FLAGS.find(flag => flags[flag] === '');
    if (empty) throw usageError(`--${empty} needs a value: write --${empty}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('check', flags, [...CHECK_VALUE_FLAGS, ...CHECK_BOOL_FLAGS]);
    const { checkCli } = await import('../src/check.ts');
    process.exitCode = await checkCli(positionals.slice(1), flags, { json: g.json, strict: g.strict, kits: repeated.kit });
    return;
  }

  // `guide`: compact offline reference cards extracted from skills/lolly/reference/*.md.
  if (cmd === 'guide') {
    const { formatGuideIndex, readGuideTopic } = await import('../src/guide.ts');
    const topic = positionals[1];
    if (!topic) { writeOut(formatGuideIndex()); return; }
    const card = readGuideTopic(topic);
    if (!card) {
      throw usageError(`Unknown guide topic "${topic}". Run \`lolly guide\` to list topics.`);
    }
    writeOut(card);
    return;
  }
  // `intent`: what a piece has to do, answered with a tool per surface and the reasons (plan
  // 350 W4). Its value flag is refused bare and a flag it does not take is refused by name.
  if (cmd === 'intent') {
    const bare = args.find(arg => arg === '--out-dir' || arg === '--c2pa');
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('intent', flags, [...INTENT_VALUE_FLAGS, ...INTENT_BOOL_FLAGS]);
    const { intentCli } = await import('../src/intent.ts');
    process.exitCode = await intentCli(positionals.slice(1), {
      render: isOn(flags.render), json: g.json, ...(flags['out-dir'] !== undefined ? { outDir: flags['out-dir'] } : {}),
      ...(isOn(flags['no-record-intent']) ? { recordIntent: false } : {}),
      ...(isOn(flags['record-prompt']) ? { recordPrompt: true } : {}),
      ...(flags.c2pa !== undefined ? { c2pa: flags.c2pa } : {}),
    });
    return;
  }

  // `bom`: Campaign Bill of Materials preview, calendar feed and multi-step execution (plan 396).
  if (cmd === 'bom') {
    const valueFlags = new Set<string>(BOM_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    const empty = BOM_VALUE_FLAGS.find(flag => flags[flag] === '');
    if (empty) throw usageError(`--${empty} needs a value: write --${empty}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('bom', flags, [...BOM_VALUE_FLAGS, ...BOM_BOOL_FLAGS]);
    const { bomCli } = await import('../src/bom.ts');
    process.exitCode = await bomCli(positionals.slice(1), {
      json: g.json,
      ...(flags.rows !== undefined ? { rows: flags.rows } : {}),
      ...(flags.sheet !== undefined ? { sheet: flags.sheet } : {}),
      ...(flags['diff-rows'] !== undefined ? { diffRows: flags['diff-rows'] } : {}),
      ...(flags['out-dir'] !== undefined ? { outDir: flags['out-dir'] } : {}),
      ...(flags.output !== undefined ? { output: flags.output } : {}),
      ...(isOn(flags['changed-only']) ? { changedOnly: true } : {}),
      ...(isOn(flags['keep-going']) ? { keepGoing: true } : {}),
      ...(isOn(flags.writeback) ? { writeback: true } : {}),
      ...(flags.c2pa !== undefined ? { c2pa: flags.c2pa } : {}),
    });
    return;
  }

  // `compose`: slides laid out from the slide master's archetypes, as a Design document
  // (plan 291 W6). Its value flags are refused bare and empty here, as check's are, and a
  // flag it does not take is refused by name.
  if (cmd === 'compose') {
    const valueFlags = new Set<string>(COMPOSE_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    const empty = COMPOSE_VALUE_FLAGS.find(flag => flags[flag] === '');
    if (empty) throw usageError(`--${empty} needs a value: write --${empty}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('compose', flags, [...COMPOSE_VALUE_FLAGS, ...COMPOSE_BOOL_FLAGS]);
    const { composeCli } = await import('../src/compose.ts');
    process.exitCode = await composeCli(positionals.slice(1), flags, { json: g.json, ...(repeated.asset ? { assets: repeated.asset } : {}) });
    return;
  }

  if (cmd === 'demo') {
    const { demoCli } = await import('../src/demo.ts');
    await demoCli(positionals.slice(1), flags, g.json);
    return;
  }

  if (cmd === 'start') {
    const { startCli } = await import('../src/system.ts');
    await startCli(g.json);
    return;
  }

  if (cmd === 'system' && positionals[1] === 'voice') {
    const { voiceCli } = await import('../src/voice.ts');
    process.exitCode = await voiceCli(positionals.slice(2), flags, g.json);
    return;
  }

  if (cmd === 'system') {
    const { systemCli } = await import('../src/system.ts');
    await systemCli(positionals.slice(1), flags, g.json);
    return;
  }

  if (cmd === 'list') {
    await (await loadRun()).listToolsCli({ json: g.json, query: flags.q, limit: flags.limit === undefined ? undefined : Number(flags.limit) });
    return;
  }

  if (cmd === 'describe') {
    const toolId = positionals[1];
    if (!toolId) throw usageError('usage: lolly describe <tool-id>', 'MISSING_ARGUMENT');
    await (await loadRun()).showToolInputsCli(toolId, { lang: (await loadEngine()).normalizeLang(flags.lang) ?? undefined, json: g.json, full: isOn(flags.all) });
    return;
  }

  if (cmd === 'run') {
    const toolId = positionals[1];
    if (!toolId) throw usageError('usage: lolly run <tool-id> [--flags]', 'MISSING_ARGUMENT');
    // `--document` takes a file path on `run` (it is an on/off flag on `validate`), so a bare
    // one parsing to "1" would read a file called "1".
    if (args.includes('--document')) throw usageError('--document needs a value: write --document=<design.json|->.', 'MISSING_FLAG_VALUE');
    await render(toolId, flags, undefined, repeated, undefined, positionals.slice(2));
    return;
  }

  if (cmd === 'prepare') {
    const { prepareCli } = await import('../src/prepare.ts');
    await prepareCli(positionals.slice(1), flags);
    return;
  }

  // `package` on a Design document writes a .lolly the app reopens, pictures and name
  // included (plan 291 W8). Anything else falls through to the compiled-document zip.
  if (cmd === 'package') {
    const { packageCli } = await import('../src/package.ts');
    const exit = await packageCli(positionals.slice(1), flags, repeated, args, { json: g.json });
    if (exit !== null) {
      process.exitCode = exit;
      return;
    }
  }

  // `measure --text` and `measure <doc> --text-layers`: where a plain text layer's lines
  // break and how tall it is (plan 291 W5). Branched here so the compiled-document
  // `measure` below is unchanged; on these branches --width and --height are the box in px.
  if (cmd === 'measure' && (flags.text !== undefined || flags['text-layers'] !== undefined || flags.layer !== undefined)) {
    const valueFlags = new Set<string>(MEASURE_VALUE_FLAGS.map(flag => `--${flag}`));
    const bare = args.find(arg => valueFlags.has(arg));
    if (bare) throw usageError(`${bare} needs a value: write ${bare}=<value>.`, 'MISSING_FLAG_VALUE');
    // An empty value (an unset variable) is refused as the bare form is; an empty --text= is text.
    const empty = MEASURE_VALUE_FLAGS.find(flag => flag !== 'text' && flags[flag] === '');
    if (empty) throw usageError(`--${empty} needs a value: write --${empty}=<value>.`, 'MISSING_FLAG_VALUE');
    refuseUnknownFlags('measure', flags, [...MEASURE_VALUE_FLAGS, ...MEASURE_BOOL_FLAGS]);
    const { measureTextCli } = await import('../src/measure-text.ts');
    process.exitCode = await measureTextCli(positionals.slice(1), flags, { json: g.json, ...(repeated.layer ? { layers: repeated.layer } : {}) });
    return;
  }

  if (cmd && ['compile', 'schema', 'inspect', 'diff', 'measure', 'optimize', 'package'].includes(cmd)) {
    const { documentCli } = await import('../src/document.ts');
    await documentCli(cmd, positionals.slice(1), flags);
    return;
  }

  // ── validate ──────────────────────────────────────────────────────────────
  // N files, one record each, exit = the worst file's code (contract B9): taking the
  // first non-flag and silently ignoring the rest was wrong-answer shaped.
  if (cmd === 'validate') {
    const files = positionals.slice(1);
    if (!files.length) {
      throw usageError('usage: lolly validate <file…> [--json] [--metadata] [--deep] [--rebuild=<session.lolly>] [--require=credential|none] [--trust-anchor=<root.pem>] [--no-default-anchors]', 'MISSING_ARGUMENT');
    }
    if (isOn(flags.document)) {
      if (files.length !== 1) throw usageError('document validation takes one compiled JSON file or one tool id.', 'CONFLICTING_FLAGS');
      const { documentCli } = await import('../src/document.ts');
      await documentCli('validate', files, flags);
      return;
    }
    // `--rebuild=<session.lolly>`: the reproducibility receipt. A different question from
    // the credential check ("do these bytes still match what was signed") - it asks whether
    // the SESSION still produces them - so it takes one artifact and answers on its own.
    if (flags.rebuild) {
      if (files.length > 1) {
        throw usageError('--rebuild compares ONE artifact against one .lolly session; name a single file.', 'CONFLICTING_FLAGS');
      }
      const { rebuildCli } = await import('../src/rebuild.ts');
      process.exitCode = await rebuildCli(files[0]!, flags.rebuild, { json: g.json });
      return;
    }
    const { validateFilesCli } = await import('../src/validate.ts');
    process.exitCode = await validateFilesCli(files, {
      json: isOn(flags.json),
      deep: isOn(flags.deep),
      require: flags.require,
      metadata: isOn(flags.metadata),
      strict: g.strict,
      verbose: g.verbose,
      trustAnchors: repeated['trust-anchor'],
      // --no-default-anchors: pinned roots only (contract section 12 O1). Absent = the
      // default set (Lolly CA root + the vendored C2PA list).
      defaultAnchors: !isOn(flags['no-default-anchors']),
    });
    return;
  }

  // `preflight` is a reserved subcommand: count and check the export you were about to
  // run, WITHOUT rendering it. It takes the same render flags a real run takes (and the
  // same pasted-URL form), because preflighting settings other than the ones a render
  // would use is worthless. The engine owns the rules; this shell only collects the
  // facts. Counts and findings only - there is no rate, price or currency in it.
  if (cmd === 'preflight') {
    const batch = flags.batch ?? (/\.(csv|tsv)$/i.test(positionals[1] ?? '') ? positionals[1] : undefined);
    if (batch) {
      const { productionBatchCli } = await import('../src/batch-production.ts');
      process.exitCode = await productionBatchCli(batch, { outDir: flags['out-dir'] || './out', preflight: true, json: g.json, strict: g.strict, jobs: flags.jobs === undefined ? undefined : Number(flags.jobs), keepGoing: isOn(flags['keep-going']), journal: flags.journal });
      return;
    }
    const rest = args.slice(args.indexOf('preflight') + 1);
    const { preflightCli } = await import('../src/preflight.ts');
    process.exitCode = await preflightCli(rest, flags);
    return;
  }

  // `install-browser`: download Chromium for the Tier-B render path (HTML-layout raster,
  // jpg/webp, pdf, video). The DOM-free formats (svg/emf/eps + data) and PNG for
  // SVG-native tools never need it. `--with-deps`/`--force` pass through.
  if (cmd === 'install-browser') {
    const { installBrowserCli } = await import('../src/install-browser.ts');
    process.exitCode = await installBrowserCli(args.slice(args.indexOf('install-browser') + 1));
    return;
  }

  // `models`: what on-device model files are staged, and the ONE command that
  // downloads any. Nothing else in this shell ever fetches a model - a missing one
  // refuses and names this command with its size (plans/183 section 0.2).
  if (cmd === 'models') {
    const { modelsCli } = await import('../src/models.ts');
    process.exitCode = await modelsCli(args.slice(args.indexOf('models') + 1), { json: g.json, yes: isOn(flags.yes) });
    return;
  }

  // The on-device ML utilities (plans/183 WS2): the discovery surface for
  // host.upscale / host.matte / host.ocr and for the three families that have no
  // bridge member (ai-detect, reword, depth). Thin wrappers over the same APIs a
  // tool hook reaches; each refuses by model name, and never downloads anything.
  if (isMlSubcommand(cmd)) {
    const rest = positionals.slice(1);
    const ml = await import('../src/ml-cli.ts');
    if (cmd === 'upscale') process.exitCode = await ml.upscaleCli(rest, flags);
    else if (cmd === 'matte') process.exitCode = await ml.matteCli(rest, flags);
    else if (cmd === 'ocr') process.exitCode = await ml.ocrCli(rest, flags, g.json);
    else if (cmd === 'detect-ai') process.exitCode = await ml.detectAiCli(rest, flags, g.json, readStdin);
    else if (cmd === 'reword') process.exitCode = await ml.rewordCli(rest, flags, g.json, readStdin);
    else process.exitCode = await ml.depthCli(rest, flags);
    return;
  }

  // `speak` / `transcribe`: the discovery surface for host.speech, on-device both
  // ways. Thin wrappers over the same API a tool hook reaches (src/speak.ts).
  if (cmd === 'speak') {
    const { speakCli, speakOptions } = await import('../src/speak.ts');
    // Piped text is accepted (`cat script.txt | lolly speak --out=x.wav`), but only
    // when stdin is a pipe: reading a terminal here would hang waiting for input
    // the caller never meant to type.
    const spoken = positionals.slice(1).join(' ')
      || (process.stdin.isTTY ? '' : (await readStdin()).toString('utf8'));
    process.exitCode = await speakCli(spoken, speakOptions(flags));
    return;
  }

  if (cmd === 'transcribe') {
    const { transcribeCli } = await import('../src/speak.ts');
    process.exitCode = await transcribeCli(positionals[1] ?? '', { json: g.json, ...(flags.lang ? { lang: flags.lang } : {}) });
    return;
  }

  if (cmd === 'moments') {
    const { momentsCli } = await import('../src/moments.ts');
    process.exitCode = await momentsCli(positionals[1] ?? '', flags, { json: g.json, csv: isOn(flags.csv) });
    return;
  }

  // `look`, `sample` and `trace`: the MCP looking tools on the command line, over the
  // same core (plans/289 D5). The source is a picture file or `-` for standard input.
  if (cmd === 'look' || cmd === 'sample' || cmd === 'trace') {
    const { lookCli } = await import('../src/look.ts');
    process.exitCode = await lookCli(cmd, positionals[1] ?? '', {
      json: g.json, output: flags.output ?? flags.out, region: flags.region, grid: flags.grid, maxSide: flags['max-side'],
      points: flags.points, radius: flags.radius, detail: flags.detail, minLength: flags['min-length'], simplify: flags.simplify,
      maxLines: flags['max-lines'], designLayers: isOn(flags['design-layers']),
      ...(flags['user-profile'] ? { userProfile: flags['user-profile'] } : {}),
    });
    return;
  }

  // `music`: a music generator tune as a file. The composition is engine code, so the
  // genres and a tune's link need no browser; the sound is Web Audio, so the file is
  // rendered by the built web shell's own Download (src/music.ts).
  if (cmd === 'music') {
    const { musicCli } = await import('../src/music.ts');
    process.exitCode = await musicCli(positionals[1] ?? '', {
      out: flags.out ?? flags.output, json: g.json,
      ...(flags.seed !== undefined ? { seed: flags.seed } : {}),
      ...(isOn(flags.shuffle) ? { shuffle: true } : {}),
      ...(flags.bars !== undefined ? { bars: flags.bars } : {}),
      ...(flags.bpm !== undefined ? { bpm: flags.bpm } : {}),
      ...(flags.transpose !== undefined ? { transpose: flags.transpose } : {}),
      ...(flags.format !== undefined ? { format: flags.format } : {}),
      ...(isOn(flags.link) ? { link: true } : {}),
    });
    return;
  }

  // `mix`: a design timeline's soundtrack, mixed without a browser (plan 183 WS3).
  // The picture of a sequence still needs the paint tier; the sound is a closed form
  // over decoded PCM, so it comes out here (src/mix.ts).
  if (cmd === 'mix') {
    const { mixCli } = await import('../src/mix.ts');
    const target = Number.parseFloat(flags.normalize ?? '');
    process.exitCode = await mixCli(positionals[1] ?? '', {
      out: flags.out ?? flags.output, json: g.json,
      ...(Number.isFinite(target) ? { normalize: target } : {}),
      ...(flags['user-profile'] ? { userProfile: flags['user-profile'] } : {}),
    });
    return;
  }

  // `assets`: list catalog asset ids so they can be passed to any `asset`-type input
  // (the engine already resolves an id → the embedded asset).
  if (cmd === 'assets') {
    // `lolly assets <folder>` reads a folder on disk, with the facts the web Assets
    // view shows for an upload.
    const library = await import('../src/library.ts');
    if (positionals[1] && await library.isFolder(positionals[1])) {
      await library.listLibraryCli(positionals[1], {
        query: positionals[2], type: flags.type, sort: flags.sort, duplicates: isOn(flags.duplicates), json: g.json,
      });
      return;
    }
    for (const flag of ['sort', 'duplicates'] as const) {
      if (flags[flag] !== undefined) throw usageError(`--${flag} works on a folder: lolly assets <folder> --${flag}`, 'CONFLICTING_FLAGS');
    }
    await (await loadRun()).listAssetsCli(positionals[1], { type: flags.type, json: g.json });
    return;
  }

  // `batch`: render many rows from a CSV/TSV, one output file per row into a DIRECTORY.
  // `--template=tool,tool` prints a starter grid instead.
  if (cmd === 'batch') {
    if (flags.output !== undefined) {
      // It used to accept --output, write `<out-dir>/01-….svg` anyway, and say nothing
      // (contract B13). A batch has many outputs; one path cannot name them.
      throw usageError('batch writes one file per row into a directory - use --out-dir=<dir>, not --output.', 'CONFLICTING_FLAGS');
    }
    if (flags.document !== undefined && flags.tool !== undefined) throw usageError('Choose --document or --tool.', 'CONFLICTING_FLAGS');
    if (flags.template !== undefined && (flags.document !== undefined || flags.tool !== undefined)) throw usageError('--template cannot be combined with --document or --tool.', 'CONFLICTING_FLAGS');
    const { batchRenderFlags } = await import('../src/batch-themes.ts');
    const source = { sizes: flags.sizes, document: flags.document, tool: flags.tool, trustTool: isOn(flags['trust-tool']), renderFlags: batchRenderFlags(flags) };
    if (flags.template !== undefined) {
      const { batchTemplateCli } = await import('../src/batch.ts');
      await batchTemplateCli((flags.template === '1' ? '' : flags.template).split(','), { json: g.json });
      return;
    }
    const csv = positionals[1];
    if (!csv) throw usageError('usage: lolly batch <rows.csv> [--out-dir=./out] [--keep-going]   (or --template=tool,tool)', 'MISSING_ARGUMENT');
    const { runBatchCli } = await import('../src/batch.ts');
    if (flags.rows !== undefined || flags['expect-plan'] !== undefined || isOn(flags.preflight) || isOn(flags['dry-run']) || isOn(flags.resume) || isOn(flags.watch) || flags.jobs !== undefined || flags.journal !== undefined) {
      const { productionBatchCli } = await import('../src/batch-production.ts');
      process.exitCode = await productionBatchCli(csv, { ...source, outDir: flags['out-dir'] || './out', keepGoing: isOn(flags['keep-going']), json: g.json,
        jobs: flags.jobs === undefined ? undefined : Number(flags.jobs), strict: g.strict, rows: flags.rows?.split(',').map(Number), expectedPlan: flags['expect-plan'], dryRun: isOn(flags['dry-run']), preflight: isOn(flags.preflight), resume: isOn(flags.resume), watch: isOn(flags.watch), journal: flags.journal });
    } else {
      process.exitCode = await runBatchCli(csv, { ...source, outDir: flags['out-dir'] || './out', keepGoing: isOn(flags['keep-going']), json: g.json });
    }
    return;
  }

  // `tool`: check and pack one tool that is in no catalog, so an agent can write a tool
  // folder, loop on the findings and hand a person the .lolly.
  if (cmd === 'tool') {
    const { toolCli } = await import('../src/tool.ts');
    process.exitCode = await toolCli(positionals.slice(1), flags, { json: g.json });
    return;
  }

  // `smoke`: render EVERY catalog tool at manifest defaults to its first Node-native
  // format, ✓/✗ per tool - the catalog-wide gate CI runs so a hooks.js regression can
  // never ship a tool that renders blank.
  if (cmd === 'smoke') {
    const { smokeCli } = await import('../src/smoke.ts');
    process.exitCode = await smokeCli({ only: flags.only, format: flags.format, json: g.json });
    return;
  }

  // `icons` / `pack`: build a Linux package (RPM) - the packager entry point (plans/197).
  // Offline + deterministic + rpmlint-clean: an app-icon or font package, ready to call
  // from a spec's %build or an OBS source service. Honours SOURCE_DATE_EPOCH.
  if (cmd === 'icons' || cmd === 'pack') {
    const { iconsCli, packCli } = await import('../src/pack.ts');
    const rest = positionals.slice(1);
    process.exitCode = cmd === 'icons' ? await iconsCli(rest, flags) : await packCli(rest, flags);
    return;
  }

  // `completion`: a static shell-completion script, printed to stdout so it can be
  // saved or sourced directly (`lolly completion zsh > ~/.zsh/completions/_lolly`).
  if (cmd === 'completion') {
    const shellArg = positionals[1];
    const { COMPLETION_SHELLS, generateCompletion } = await import('../src/completion.ts');
    if (!COMPLETION_SHELLS.includes(shellArg as (typeof COMPLETION_SHELLS)[number])) {
      throw usageError(`usage: lolly completion ${COMPLETION_SHELLS.join('|')}`, 'MISSING_ARGUMENT');
    }
    await writeOut(await generateCompletion(shellArg as (typeof COMPLETION_SHELLS)[number]));
    return;
  }

  // `tui`: the interactive terminal shell, from the same install (plans/202 WP1.4). It
  // runs as a child with stdio inherited, so the terminal and the exit code pass
  // through and this process still writes nothing to stdout.
  if (cmd === 'projects') {
    const { projectsCli } = await import('../src/projects.ts');
    await projectsCli(positionals.slice(1), flags, g.json);
    return;
  }
  // `app`: serve a built web app on one local address and open it in the installed
  // browser. Runs until that browser closes.
  if (cmd === 'app') {
    const { appCli } = await import('../src/app.ts');
    process.exitCode = await appCli(positionals.slice(1), flags);
    return;
  }
  if (cmd === 'tui') {
    const { tuiCli } = await import('../src/tui.ts');
    process.exitCode = await tuiCli(args.slice(args.indexOf('tui') + 1));
    return;
  }

  // ── a pasted lolly.tools link ─────────────────────────────────────────────
  // A fully-configured tool URL: parse it into a toolId + query and run it as if the
  // query were --flags (the URL-mode-as-CLI principle). Any --flag=val after the URL
  // overrides the URL's params - "the URL as settings, then edit".
  if (/^https?:\/\//i.test(cmd ?? '')) {
    const ref = (await loadEngine()).parseToolUrl(cmd!);
    if (!ref) throw usageError(`Not a recognised Lolly tool URL: ${cmd}`, 'BAD_URL');
    const urlParams = Object.fromEntries(new URLSearchParams(ref.query));
    // No `profile` remap any more: url-mode's `profile` IS the press condition and so is
    // the CLI's `--profile` (contract B1). The user-profile FILE has its own name,
    // `--user-profile`, so a share link and a flag can no longer mean different things.
    const merged: Record<string, string> = { ...urlParams, ...flags };
    note(`→ ${ref.toolId}${ref.format ? ` (${ref.format})` : ''} from URL`);
    // In URL mode `export` is a bare PRESENCE flag ("auto-download on open") - the web
    // Share dialog's default link emits `…&format=png&export`, so URLSearchParams gives
    // export=''. That empty string is NOT a format: coalesce it to undefined so the URL's
    // own `format=` param (kept in the params, read by runToolCli) or the path-segment
    // format wins. An explicit CLI `--export=svg` is non-empty and still overrides.
    const toleratedUrlKeys = new Set(Object.keys(urlParams).filter(key => !(key in flags)));
    // The same keys are the link's own choices, which never pick a file on this computer.
    await render(ref.toolId, merged, ref.format ?? undefined, repeated, toleratedUrlKeys, positionals.slice(1), toleratedUrlKeys);
    return;
  }

  // ── the bare-tool-id sugar ────────────────────────────────────────────────
  const toolId = cmd!;
  // No flags (or only --lang) → show the tool's input schema. `lang` is reserved (see
  // engine/src/url-mode.ts), never a tool input, so it doesn't count as "a flag was
  // given" for the describe-vs-render branch. `lolly run <id>` renders at defaults.
  // Global flags are not "a flag was given" either: `lolly qr-code --quiet` still means
  // "tell me about this tool", and `--json` on a bare tool id is the machine-readable
  // spelling of `describe`, not a render request.
  // Files after the tool id (`lolly logo-wall logos/*.png`) are a render request too:
  // they become rows of the tool's dropToAdd input (src/block-files.ts).
  const GLOBAL = new Set(['lang', 'quiet', 'verbose', 'strict', 'json']);
  const flagKeys = Object.keys(flags).filter(k => !GLOBAL.has(k));
  const files = positionals.slice(1);
  if (flagKeys.length === 0 && files.length === 0) {
    beginCommand('describe', g.json);
    await (await loadRun()).showToolInputsCli(toolId, { lang: (await loadEngine()).normalizeLang(flags.lang) ?? undefined, json: g.json });
    return;
  }
  await render(toolId, flags, undefined, repeated, undefined, files);
}

/** The one render call site: every path (verb, sugar, URL) funnels through it, so the
 *  flag→argument mapping cannot drift between them. */
async function render(
  toolId: string,
  flags: Record<string, string>,
  urlFormat?: string,
  repeated: Record<string, string[]> = {},
  toleratedUnknown: ReadonlySet<string> = new Set(),
  files: readonly string[] = [],
  linkParams?: ReadonlySet<string>,
): Promise<void> {
  if (isOn(flags.json)) {
    // `--json` on a render is deliberately absent at GA (contract section 3): run's stdout IS
    // the artefact. Accepting and ignoring the flag is the silent class this shell has
    // spent its whole life removing.
    throw usageError(
      '--json is not available on a render: stdout carries the exported bytes. It is supported on list, describe, assets, validate, smoke and batch.',
      'UNSUPPORTED_FLAG',
    );
  }
  const {
    output, export: fmt, share, link, verify, 'html-fallback': htmlFallback,
    json: _json, quiet: _quiet, verbose: _verbose, strict: _strict,
    ...params
  } = flags;
  // --password-stdin (contract B15) keeps the password out of argv, where `ps` can read
  // it. It replaces the value the rest of the pipeline reads, so nothing downstream
  // needs to know which way it arrived.
  if (params.inputs === '-' && isOn(flags['password-stdin'])) throw usageError('--inputs=- and --password-stdin cannot share stdin.', 'CONFLICTING_FLAGS');
  const password = await resolvePassword(flags, readStdin);
  if (password !== undefined) params.password = password;
  delete params['password-stdin'];

  if (/\.lolly$/i.test(toolId)) { const {runDesignToolPackage} = await import('../src/design-tool.ts'); await runDesignToolPackage(toolId, flags); return; }
  await (await loadRun()).runToolCli({
    toolId,
    params,
    cliFlags: flags,
    repeated,
    outputPath: output,
    format: (fmt || undefined) ?? urlFormat,
    share: share !== undefined || link !== undefined,
    verify: verify !== undefined,
    htmlFallback: isOn(htmlFallback),
    rejectUnknown: true,
    toleratedUnknown,
    files,
    ...(linkParams ? { linkParams } : {}),
  });
}

// Re-exported so scripts/validate-catalog.ts can refuse a tool id that would shadow a
// subcommand, and so the contract's frozen word list has exactly one home.
export { RESERVED_SUBCOMMANDS, EXIT };
