# Render with the CLI

Most formats render on this machine with nothing else installed. The rest need a paint engine, and the CLI finds one for you.

<!--i:eti-layers-->
## What the CLI can render

::: figure cli-rendering-tiers
Each rung adds formats. The CLI takes the lowest rung that can write the format you asked for.
:::

1. **Nothing extra.** SVG, SVGZ, EMF, WMF, EPS, EPS-CMYK, DXF, HTML and the data formats (JSON, CSV, ICS, VCF, Markdown) are written in Node. So are the caption files (`srt`, `vtt`, `ttml`, `scc`) and the palette files (`css`, `scss`, `gpl`), filled from a tool's own text template. So are `penpot` from an `<svg>`-based tool and Lottie, IDML and Premiere XML from a Lolly Design document. So is `pptx` from a Lolly Design document whose frames are built on a slide master, unless it composes text stories. So are the audio and MIDI files a tool's own export hook writes, such as `lolly rondocode --export=mid`.
2. **Pixels from a vector tool.** resvg turns an `<svg>`-based tool's own SVG into pixels with no browser. PNG, BMP, JPEG XL, the HDR stills (`--hdr=1` with `png` or `jpg`) and the float formats EXR and HDR come from that frame. This rung draws only what was measured to come out as the browser draws it: a tool whose `browser-free.json`, written from measured evidence beside the manifest, says so and still matches the tool's version and files (today Asset Export, Gradient, Logo Wall, QR Code, Signature and Wordmark, and never a sideloaded or remote tool), and none of its drawings that holds an animated or WebP picture, a picture shrunk to less than half its size, a gradient that fades through transparency, a blend inside a filter, noise, pixel-snapped rectangles off the pixel grid, text in fallback faces or pixels a hook computed with a canvas. A Lolly Design page's PNG on this rung is refused and accepted the same way. The CLI says why when it passes a job up a rung. With no paint engine the export stops with that reason, says how to go on and writes nothing.
3. **Everything else.** JPG, WebP, AVIF, TIFF, other PPTX, video, most PDFs, PNG from page-layout tools, `ico` and `txt` need a paint engine: a running Lolly desktop app, an installed one the CLI starts in the background or the CLI's own headless Chromium.

On the second rung, refusing is the default. When every reason only changes how the picture looks, such as a tool not measured yet, characters from fallback faces, or edges or colours a little apart, `--allow-browser-free` draws the picture anyway. The CLI then warns that the picture may differ from the app's and records the acceptance in the Content Credential (`accepted` beside `renderer`). The flag never draws a picture that would be wrong rather than different: a WebP or CMYK picture resvg leaves blank, an experimental tool's missing DRAFT mark, a paged document, pixels a hook computes on a canvas, HTML, live text, an animation, a CSS transform, or a picture that is turned, missing or left out. `lolly tui --allow-browser-free` makes the same choice in the terminal app. The MCP server has no such option.

`lolly list --json` reports which rungs this machine has, and why any is missing ([Discovery, for an agent](/info/cli-reference.html#discovery-for-an-agent)).

### Formats with no browser

The CLI renders in a headless DOM (jsdom). These formats come from the template's own shapes and data, with no rasteriser. The CLI has the app's HarfBuzz text shaping (`host.text`), so text becomes vector paths at export. EPS and DXF carry text as geometry that needs no fonts. EMF keeps plain runs as editable text records unless you pass `--text=outline`. Font-driven tools, such as a wordmark built on `host.text`, render here too.

Shaping reads `ttf`, `otf` and `woff2` fonts from the catalog and the tool's own folder under the content root. A `woff2` face is decoded first with the app's decoder.

`penpot` packs the brand's colours and design tokens with the vector shapes. Type styles come from the app's own font-role read, so a CLI archive carries no library typographies. An HTML-layout tool has no root `<svg>`, so it goes to the paint tier and reports that first.

`txt` is the rendered page as plain text, so it needs the paint tier. `jpg` and `jpeg` are two spellings of one format, and either flag works on any tool.

### The paint tier

`LOLLY_RENDERER=auto` (the default) tries three renderers in order:

1. a Lolly desktop app that is **already listening**: the app writes its loopback port and a per-launch token to `render.json` in its data directory, and the CLI sends the job there and reads the bytes back;
2. an **installed** app, started in its hidden `--render-server` mode and given a bounded wait. An app too old to have that mode is never started, because it would open a window; `lolly list --json` says so by name;
3. the CLI's own **headless Chromium**, which drives the built web shell.

`LOLLY_RENDERER=desktop` or `chromium` pins one renderer. With `desktop`, an app failure is reported and nothing renders elsewhere. `LOLLY_DESKTOP_BIN` points at an app executable in an unusual place, and `LOLLY_RENDER_SERVER` points at a `render.json` directly. `lolly list --json` reports the choice as `result.environment.renderer` (`desktop-running`, `desktop-installed`, `chromium` or `none`) and the order under `result.environment.tiers.desktop`.

For Chromium, install it once with `lolly install-browser` and build the web shell with `pnpm run build:web`. `LOLLY_BROWSER_PATH` uses a browser binary you already have, `LOLLY_BROWSER_CHANNEL=chrome` uses an installed Chrome or Edge, and `LOLLY_WEB_DIST` or `LOLLY_WEB_BASE` points at a web shell built or served elsewhere.

The web shell needs WebGPU, so Chromium starts with SwiftShader, its software WebGPU adapter, by default. Every machine then gets the same GPU results, and a CI runner with no GPU renders the same files as a laptop. Every 2D canvas is drawn on the CPU, so a repeat render of the same input draws the same pixels. The page is cross-origin isolated with production's headers, so threaded on-device models run under the same rules as in a browser.

<a id="a-design-deck-with-no-browser"></a>
### A Lolly Design deck with no browser

For a static Lolly Design document, `--export=pdf --text=outline` writes the deck in Node with the app's drawing operations and PDF finishing: authored page sizes, outlined words, JPEG and PNG pictures, print page boxes, bleed and marks, PDF/X metadata and final Content Credentials.

```bash
lolly run design --boxes-data=slides.json --export=pdf --text=outline --bleed=3mm --marks=crop,reg --output=deck.pdf
```

A static Lolly Design frame also exports as `svgz` with no browser (select one with `--s=<frame-id>`). A colour written as `var(--brand-primary, #1e293b)` draws the design system's colour, as in the app. The value after the comma draws only when the design system has no such colour. Outlined strike-through and underline keep each run's font weight, colour and placement in SVG, SVGZ and PDF. An underline clears descenders as in the browser. A shared link's **Convert paths** setting is kept; by default words stay editable.

A picture with its own Content Credential stays on this path. As in the app, the file's credential lists the picture as an ingredient, with every other credentialed catalog or uploaded picture the document places on any page.

Some documents take the browser route, and the CLI reports the reason: live text, composed text stories, password-protected PDFs, themed asset compositions, watermarks, unsupported effects or picture formats and runs whose glyph or decoration metrics cannot be resolved. The CLI sends the document once. A failed finishing or security pass fails the export, even with `--html-fallback`, and a hook failure is never retried as a tier limit. `pdf-cmyk` always takes the browser route, and a packed `.lolly` uses the app's exporter. `lolly list --json` lists `pdf` among Lolly Design's `nativeFormats` as a candidate; each document is still checked.

### Capture a web page

`url-shot` captures a live page from the terminal through the headless Chromium, as PNG, JPG, PDF or SVG. WebP capture needs the desktop app. The SVG is drawn geometry, not a screenshot. The page is walked into vector shapes, text is outlined from the fonts the page loaded and the result is checked against a screenshot taken at the same moment. Only what has no vector form, such as canvas, video and embedded frames, goes in as a picture.

### The output extension is a format request

An extension picks a format and is checked like one. If the tool does not declare that format, the run stops instead of writing the tool's first format under your filename:

```bash
$ lolly qr-code --output=qr.csv
Error: --output=qr.csv asks for ".csv", which "qr-code" does not produce. Supported: svg,
penpot, png, jpeg, webp, avif, tiff, pdf, pdf-cmyk, cmyk-tiff, eps, eps-cmyk, dxf, emf,
svgz, wmf, bmp, jxl, jxl-lossless. Name one with --export=<format> if you meant to write
it under that filename anyway.
```

To opt out, name the format: `lolly qr-code --export=svg --output=qr.notes` writes SVG under that name and exits `0`. An `--output` with no extension renders the tool's default format.

<!--i:eti-crop-->
## Size, units and print

Everything that is not a reserved flag is a tool input, checked against the tool's manifest. Size, units and print settings are reserved flags. An A4 page:

```bash
lolly wordmark --text="Ship today." --width=210 --height=297 --unit=mm --export=pdf --output=page.pdf
```

`--unit` takes `px` (the default), `mm`, `cm`, `in`, `pt` or `pc`, and `--dpi` sets raster resolution for physical units (300 by default). `--bleed=<dim>` and `--marks=crop,reg,bleed,bars,prov` add print bleed and marks. They need no browser for an outlined Lolly Design PDF and use the paint tier for other print formats. A `prov` label with letters the mark font lacks, such as a name in Arabic, also uses the paint tier, which draws that label as a picture.

`--press-profile=fogra39` (or `fogra51`, `swop`, `gracol`) **names** the CMYK press condition in the PDF's output intent. The CLI has no profile store, so it cannot embed a profile. A named-only intent is not PDF/X-4: the output intent is written, but the PDF/X-4 version claim is not. Only the web shell can embed a profile you loaded today.

`--spots=process` prints every spot ink of the design system with the four process inks, as a link's `_spots=process` does. Any other value is a usage error, so a typo never comes back looking like a four-colour file ([Spot inks as process](/info/exporting.html#spot-inks-as-process)).

::: note --profile means the press condition
`--profile` is an alias of `--press-profile`, matching URL mode's reserved `profile` parameter. A link's `profile=fogra51` and a typed `--profile=fogra51` mean the same thing. A user-profile JSON file has its own flag, `--user-profile=<file.json>`.
:::

`lolly preflight` counts and checks a print job before you render it ([Preflight an export](/info/cli-automation.html#preflight-an-export-lolly-preflight)).

<!--i:eti-stamp-->
## Provenance on every file

Like the app, a CLI render carries two marks by default:

- a [Content Credential](/info/content-credentials-identity.html), signed with an anonymous on-device certificate unless you [set up your own identity](/info/cli-signing.html);
- the [Lolly Imprint](/info/exporting.html), a pixel watermark, in the formats whose bytes can carry a mark.

It also records the [design system](/info/exporting.html#the-design-system-record) it drew with and prints that line before `✓ Wrote`. The design system is the one a `--file` tokens document names, else the active terminal design system, else the catalog's own tokens.

`--no-provenance` turns off the credential, the Imprint and the durable mark. Both default marks embed a fresh timestamp, so the same flag is also the switch for byte-identical output; `smoke` and `batch` apply it themselves ([How far byte-identical output goes](/info/cli-automation.html#how-far-byte-identical-output-goes)). `--c2pa=off` and `--imprint=0` each turn off one mark. `--no-madewith` leaves out the design-system record. A tool opts out for everyone with `render.c2pa: false`. An on-device privacy utility never carries either mark.

A render whose placed sources still need a licence decision writes the file and exits `4`, so a pipeline cannot ship it unnoticed. `--rights=private` marks the render as private. That settles a choice that only matters once a file is shared ([Creative rights and credits](/info/creative-rights.html)). Check any file with `lolly validate` ([Verify a file](/info/cli-reference.html#verify-a-file-lolly-validate)).

<!--i:eti-film-->
## Video and timelines

`--export=mp4`, `webm`, `gif`, `apng` or `webp-anim` drives the app's own sequence renderer inside the headless Chromium. The CLI hands the built web shell the tool's state. The shell records its timeline through WebCodecs, and the finished file comes back as bytes. A Lolly Design timeline, a deck's `pptx` and an animated tool's `gif` all take this path, so the file matches what the export panel writes.

`--fps=60 --seconds=6 --codec=h264 --vq=best` renders six seconds at 60 frames a second in H.264. `--wait=2` holds two seconds before the first frame, for a tool that fades in. These are the export panel's Frame rate, Duration, Start after, Codec and Quality fields, passed as the URL parameters `fps`, `seconds`, `wait`, `codec` and `vq`. A share link carrying them renders the same clip. `--seconds` sets an exact length even for a tool that would run to the end of its material. Without these flags the tool's defaults apply: 30 frames a second and the length the tool or its material sets. Use `--codec=h264` when the file must play everywhere, because Auto may pick AV1.

For Lolly Design movies, `--seqrange=2,5` exports the authored two-to-five-second range with its mix. `--motionblur=8,180` blends eight subframes with a 180-degree shutter. It supports SDR flat Sequence output; unsupported colour and tilt paths fail with an error. Neither setting changes audio timing.

A long movie can take much longer to render than to play. The CLI waits while the render reports progress: each frame restarts a ten-minute idle wait. A stall stops the render, and a page crash fails at once. Set `LOLLY_EXPORT_IDLE_TIMEOUT` in seconds to allow more (`1800` is thirty minutes); desktop render endpoints use `LOLLY_CLI_TIMEOUT` instead. A web shell built before progress reporting gets the longer wait but cannot restart the timer, so rebuild that web shell.

::: details Measured times and sizes
Measured in September 2026 on one machine (Apple silicon, a built `shells/web/dist` and the headless Chromium), from a nine-box animated `design` state and a four-slide deck. Your numbers will differ.

| Command | Wall | What came out |
|---|---|---|
| `design --z=… --export=mp4` | 20.9 s | 359,632 B: AV1, 1920x1080, 30 fps, 90 frames, 3.00 s |
| `design --z=… --export=webm` | 24.0 s | 359,579 B: AV1 in Matroska, the same frames |
| `design --z=… --export=gif` | 30.7 s | 1,030,239 B: 1920x1080, 45 frames |
| `design --z=… --export=apng` | 95.9 s | 8,905,914 B |
| `design --z=… --export=pdf` | 32.8 s | 29,882 B |
| `deck-studio --export=pptx` | 7.0 s | 383,207 B: 4 slides, layouts and media |
| `design --bx=…` with an audio box, `--export=mp4` | 8.4 s | 69,801 B: AV1 video plus AAC, 48 kHz stereo |

A timeline with an audio box comes back with sound and a master pass: the last file peaks at the -1 dBTP limiter's ceiling. `tests/cli-tierb-video.test.ts` renders an mp4 and a pptx through the built web shell and reads both back. The test skips by name when the web shell or the browser is missing.
:::

::: warning Video bytes change from run to run
The browser's paint and encode move between runs. Compare video by rendering and inspecting, never by digest.
:::

### Review a timed composition

Use `--export=png --cuts=6 --output=frames.zip` for six evenly spaced stills, or `--sampletimes=0,1.5,3` for exact timeline seconds. One time gives one image; several give a ZIP of PNG, JPG, WebP or SVG stills, or one paged PDF. Both need the paint tier and exit `3` without one. Times must increase and fall before the timeline ends. They cover native timed layers and refuse unsupported animated media. [Contact sheets](/info/url-export.html#contact-sheets) has the full contract.

### Motion delivery checks

`lolly inspect --motion movie.webm` checks a delivered file with `ffprobe` and `ffmpeg`, when they are installed. It reports dimensions, duration, frame rate, audio, loudness and true peak, plus black, frozen and silent spans for review. A missing decoder gives an explicit not-run result. A missing decoder is reported as not run. To check a video against agreed numbers, see [Production checks](/info/production-checks.html#check-a-video-delivery).

### A music generator tune (lolly music)

`lolly music` writes a [music generator](/info/music-generator.html) tune to a file. Name a genre, or paste the link the music generator's link button copies:

```bash
lolly music list
lolly music jingle --seed=5 --out=jingle.wav
lolly music jingleRock --shuffle --bars=32 --json
lolly music 'https://lolly.tools/#/music?style=sugar&seed=7&bars=64&lead=glockenspiel' --out=sugar.wav
```

`lolly music list` prints the genre ids, one per line. A genre with no `--seed` uses seed 2024, so the same command always writes the same tune. `--shuffle` picks a seed and reports the seed, so you can make the tune again. `--bars` (4 to 512), `--bpm` (50 to 220) and `--transpose` (-6 to 6) set the length, tempo and key shift. Every other choice travels in the link's own parameters: tune a track by ear in the app, copy its link and render the link here.

`--link` prints the tune's link and renders nothing. With `--json` it also reports the genre, seed, bars, key, tempo and length in seconds, with no browser started.

The sound is Web Audio, so the render runs in the web shell, like a browser-only export format. The file is the same file the app's Download makes: full quality, with Content Credentials that record how the music was made and its CC BY 4.0 licence. WAV is the default. `--format=m4a` (or an `--out` name ending in `.m4a`) writes AAC where the browser has an encoder; a browser without one writes WAV and warns. Without `--out`, the file takes the app's own name for the tune in the working directory.

To make several tunes, loop over seeds:

```bash
for seed in 1 2 3 4 5; do lolly music jingle --seed=$seed --bars=48 --out=jingle-$seed.wav; done
```

### The soundtrack, with no browser (lolly mix)

The frames need a paint engine; the sound does not. A timeline's mix is a closed form over decoded audio. Every number in the mix (the equal-power pan, the fades, the ducking, the BS.1770 loudness meter, the -1 dBTP true-peak limiter) comes from engine code shared with the app. `lolly mix` lets a pipeline hear a timeline, compare two mixes or feed a mastering step with no Chromium.

It takes a design state as a share link, a bare query or a file holding one, or a plan JSON (`{ totalSec, clips: [{ id, src, startMs, durMs, … }], bed }`):

```bash
lolly mix 'https://lolly.tools/#/tool/design?bx=…' --out=mix.wav
lolly mix ./plan.json --out=mix.wav --normalize=-16
```

`--normalize=<LKFS>` sets a loudness target (`-14`, `-16`, `-23`); without it the mix is not normalised. The limiter runs either way. The result is bit-identical to the app's; a test runs both over one specification.

Node reads WAV and Lolly's generated ZzFXM songs. An mp3, m4a, opus, flac or webm clip needs a codec this shell does not have. Such a clip is **named and left out** rather than mixed as silence. A timeline where nothing decodes is refused. The catalog's own music is `.opus`, so a state that uses a shipped loop is refused and told which route works: `lolly design --export=wav`, through the paint tier. The Node plan reader also leaves out volume keyframes and the crossfades a sequence lane derives from its neighbours, with a warning. A plan JSON can carry crossfade values itself. [CLI file and media utilities](/info/cli-files.html#text-to-speech-and-back) lists the decoder limits.

A rondocode song can be the whole soundtrack: give `lolly mix` a `.rondo` file, a `.rondo.json` file or a `rondocode.com` share link, and `--seconds=<n>` for its length (without it, the song's own arrangement, or eight cycles):

```bash
lolly mix ./acid.rondo --seconds=20 --out=acid.wav --json
```

The song's code runs in the `vm` execution class (QuickJS in WebAssembly with no host), inside a worker the CLI stops when its time runs out. One line on stderr says so, with the renderer's version and seed. A part the render cannot play gives a warning with its own code (`RONDO_PART_MIC`, `RONDO_PART_SING`, `RONDO_PART_SAMPLE`), so `--strict` exits `2`. `--json` carries the class and findings under `result.song`. A plan clip can point at a song, and so can a tool's audio input (`lolly audiogram --audio=acid.rondo`).

A mix that holds a song is signed with Content Credentials that record each song as a source: its name, the SHA-256 of its `.rondo.json` and how it was rendered. When the whole file is one song, the credential and the WAV's comment tag also say the music was computed from the song's code with no trained model. The CLI reads the file back and lists the songs its credential records; `--json` carries them under `result.credentials`. `--c2pa=off` or `--no-provenance` leaves this out. `--sign-key`/`--sign-cert` sign with your identity. A mix with no song carries no credential.

<!--i:eti-images-->
## Pictures into a list

Some tools take many pictures, one row each. In the app you drop them on a list, such as Lolly Logo Wall's **Logos**. The CLI takes the same pictures in three ways. Each file becomes one row with the picture and every other field at its default, as a drop does. Each picture is read into memory on this machine and never uploaded.

```bash
# Files after the tool id, such as a shell glob
lolly run logo-wall logos/*.png logos/*.svg --output=wall.svg

# One flag per picture
lolly run logo-wall --logos-file=acme.svg --logos-file=orbit.png --output=wall.png

# A list of paths, one per line, on stdin or in a file
ls logos/*.svg | lolly run logo-wall --logos-files=- --output=wall.svg
lolly run logo-wall --logos-files=sponsors.txt --output=wall.svg

# A partner's current logo from their brand page, an address or a folder
lolly run logo-wall --logos-from=https://example.com/brand/acme/ --logos-surface=dark --output=wall.svg
```

Files after the tool id work when the tool has exactly one such list. `--logos-file=-` reads one picture's bytes from stdin, as in `cat logo.png | lolly run logo-wall --logos-file=- --output=wall.svg`. A path list skips blank lines and lines that start with `#`. The new rows go after any the run already has from `--logos=` or `--logos-data=`: first the files after the tool id, then each `--logos-file`, then the `--logos-files` list. A file that cannot be read or is not a picture stops the run with exit `2` before anything is drawn. So do files given to a tool with no such list.

Lolly Logo Wall's template is one `<svg>`, so its SVG and PNG need no browser here, in the TUI or on the MCP server. An agent on the MCP server gives each logo as a `data:` URL or a public `https:` URL in the row's `logo` field.

### A sponsor wall with tiers

Give each logo a tier, and Lolly Logo Wall lays out each tier as its own group of rows under a heading with the tier's name. Tiers keep the order in which they first appear. A CSV with a `logo` column and a `tier` column builds the wall. A relative path in the CSV is looked up from the working folder, then from the CSV's own folder, so the CSV can sit with its pictures:

```csv
logo,tier
acme.svg,Gold partners
orbit.svg,Gold partners
bolt.png,Silver partners
leaf.png,Silver partners
tower.svg,Supporters
```

```bash
lolly run logo-wall --logos-data=sponsors/sponsors.csv --output=sponsors.svg
lolly run logo-wall --logos-data=sponsors/sponsors.csv --tierHeadings=0 --tierSizing=even --output=sponsors.png
lolly run logo-wall --logos-data=sponsors/sponsors.csv --transparentBg=0 --background=ffffff --output=sponsors.png
```

With **Tier sizes** on Step down, the default, each tier below the first puts one more logo in a row than the tier above, so higher tiers read larger. Same size gives every tier the **Columns** setting. Presence, Size % and Balance sizes still apply to each logo inside its tier. Step and repeat ignores tiers. A wall whose logos carry no tier is one even grid. In the app, the **Tier** field is in each logo's block. A link carries the tier in the row: `--logos='[{"logo":"acme.svg","tier":"Gold partners"}]'`.

### A wall at another shape

`--width` and `--height` lay out the wall again for the shape you ask for, instead of fitting the 1280 x 720 wall into that shape with empty bands. Each row takes fewer or more logos, so each logo keeps about the shape it has at 1280 x 720. The tiers and their headings follow:

```bash
lolly run logo-wall --logos-data=sponsors/sponsors.csv --width=1080 --height=1920 --output=story.png
lolly run logo-wall --logos-data=sponsors/sponsors.csv --width=210 --height=297 --unit=mm --output=a4.svg
```

A tall 1080 x 1920 wall set to 4 columns has 2 in its top row; a 3:1 banner has 5. Padding, spacing and headings keep their size against the whole picture. A step and repeat backdrop stacks fewer or more rows the same way. The app, the TUI and the MCP server use the same layout for SVG and PNG. The app's canvas and the TUI's preview show that layout as soon as you set the size. A size of 1280 x 720, or any size of that shape, gives the wall exactly as drawn.

### Steps that read pixels

Four of Lolly Logo Wall's steps read pixels: Balance sizes, Trim margins, Remove white backgrounds and tracing an image logo for Render as vector. They run where the shell has a 2D canvas: in the app, and in this CLI, the TUI and an MCP server you run yourself when `@napi-rs/canvas` is installed. Without a canvas, as on a serverless deployment of the MCP server, the wall still renders and a warning lists each skipped step. Render as vector still recolours an SVG logo there, because recolouring needs no pixels.

<!--i:eti-shapes-->
## Composed tools

Some tools place another tool's render as an asset, declared in the manifest (`composes`), with no tool-to-tool imports. No tool in the public catalog declares `composes` today; a brand pack's tool can, such as a badge that places a `qr-code` render. The runtime resolves the composed render on mount, so the outer tool renders with **no extra flags**.

On the CLI an SVG child composes and stays vector. A raster child is left out, and the outer tool renders without that slot. The app composes a raster child.

<!--i:eti-link-->
## Run a share link

A pasted `lolly.tools` tool link can be the **first argument**. The CLI splits the link into a tool id and its inputs. Any flag after the link overrides what the link carried:

```bash
lolly 'https://lolly.tools/t/qr-code?url=https://example.com&color=%230c322c' --export=svg --output=qr.svg
lolly 'https://lolly.tools/#/tool/qr-code?url=https://example.com&color=%230c322c' --export=svg --output=qr.svg
lolly 'https://lolly.tools/tool/qr-code.svg?url=https://example.com' --output=qr.svg
```

The first is the link from the app's address bar and Share dialog, the second the older route form and the third the embed URL, whose extension picks the format. The `/tool/<id>` spelling, a bare `/<id>` and a `lolly://` link work too. Anything else is a usage error naming the URL, never a render of the tool's defaults.

The reverse is `--share` (or `--link`), which prints a link for the inputs you passed instead of rendering:

```bash
lolly qr-code --url=https://example.com --share
```

<!--i:eti-help-->
## When the browser tier fails, ask it why (--tier-b-debug)

A failed paint-tier render exits `3` and says which step ran out of time. `--tier-b-debug` (or `LOLLY_TIER_B_DEBUG=1`) keeps the headless page's console, page errors and network log, times every step and **on failure** writes them to `<output>.tier-b-debug.log`, or to `lolly-tier-b-debug-<tool>.<format>.log` in the working directory when there is no `--output`. A run that succeeds writes nothing, and each section stops at 500 lines.

```bash
$ lolly wordmark --export=jpg --tier-b-debug --output=fail.jpg
Error: Cannot export "jpeg". Reason: The web shell produced no "jpeg" file for "wordmark"
in time … Timed out in step "wait for the jpeg download" after 59.9s.
Debug log: ./fail.jpg.tier-b-debug.log  No file was written.
```

::: details What the debug log holds
The log lists each step with its time, then the page's console and network entries. The last step is where the render stopped:

```bash
$ cat fail.jpg.tier-b-debug.log
Lolly Tier-B debug - wordmark.jpeg
failed: no "jpeg" file (step "wait for the jpeg download" after 60.0s)

STEPS (the last one is where it stopped)
  serve the built web shell: 0.00s
  launch the browser: 0.27s
  open the tool page: 0.03s
  wait for the jpeg download: 59.97s

CONSOLE (1)
  [0.31s] error: stub dist: no export path here

NETWORK (1)
  [0.28s] 200 GET http://127.0.0.1:49404/
```
:::

A Lolly Design document reaches the page as a `.lolly` file, and that step has its own time limit. When the page has not asked for the file within 45 seconds, the error says what the page showed: still loading on a busy machine, part way through opening the file or stopped at its WebGPU startup check.

<!--i:eti-sliders-->
## Flags

Every reserved flag below works on `lolly run` and on the bare `lolly <tool-id>` form. Anything else is a tool input (`--<inputId>=<value>`). A bare flag with no `=` is true, for boolean inputs. Flags that apply to every command, such as `--json` and `--strict`, are in the [CLI reference](/info/cli-reference.html#global-flags).

::: details Output and format
| Flag | Meaning |
|---|---|
| `--output=<path>` | Write to a file (`-` is stdout). Omit it to stream to stdout. |
| `--filename=<name>` | Name the output file in the working directory, without a path. `--output` wins if both are given, with a warning. |
| `--export=<fmt>` | Output format (`png`, `svg`, `pdf`, `gif`, …). Defaults to the `--output` extension, then the tool's first format. Refused by on-device transform tools ([CLI file and media utilities](/info/cli-files.html)). |
| `--input.<id>=<value>` | Set a tool input whose id is also a CLI flag, such as `width`, `height`, `format` or `text`: `lolly run wordmark --input.text=Harbour`. Without it the value goes to the flag, and `--text=Harbour` is refused because `--text` takes `outline` or `live`. |
| `--text=outline\|live` | Vector text as paths or editable text. `svg` defaults to `outline`. `emf` defaults to `live`: metafile text records, editable in Office and Google Slides, with runs the format cannot express (tracking, feature settings, strokes, skew) outlined per run. `live` cannot apply to `wmf`, `eps` or `dxf`, and an `svg` from the paint tier is outlined, the app's default; both cases warn. `outline` on `emf` reaches the paint tier as `_text=outline`, so a run no font can draw goes in as a picture there, as it does in the app. |
| `--missing-font=fail\|fallback` | What a named font family with no font file here does. `fail`, the default, writes nothing and exits `4` with the family and the input or Design layer that asks for the family. `fallback` draws the words in another face and warns with the family. Generic families and every face the design system, the catalog or the platform has never stop a render ([what the check reads](/info/cli-reference.html#shell-completion-lolly-completion)). |
| `--html-fallback` | Opt in: when the format cannot be produced here, write HTML under a `.html` name instead of failing. Hook, integrity and PDF finishing failures still fail. |
| `--allow-browser-free` | Opt in: draw a PNG, BMP, JPEG XL, EXR, HDR or HDR still without a browser where the browser-free route refused the picture only because it may differ from the app's. Warns (a gate warning, so `--strict` exits `4`) and records the acceptance in the Content Credential. A picture that would be wrong is still refused ([What the CLI can render](#what-the-cli-can-render)). |
| `--export-report=<path>` | After the file is written, compare what was asked for with what the file holds, read from its bytes: container, size, page count, resolution, duration and frames, alpha, colour model, HDR signalling, Content Credentials presence, encryption and fonts. The JSON report is bound to the bytes by SHA-256 (`-` writes it to stderr). A value the file cannot supply is a gap, never a pass, and each difference warns, so `--strict` exits `4` when the file is not what was asked for. A credential is reported as present, not verified; run `lolly validate` for that. For a PDF the report adds 32 accessibility checks, each passed, failed, not applicable or needing a person; it never says a PDF is accessible or compliant. With `--bleed` or `--marks`, a PDF with a trim box is compared with the trim, one with only a media box with the whole sheet and a CMYK TIFF with the whole sheet's pixels. On-device transforms refuse the flag. |
:::

::: details Size, print and colour
| Flag | Meaning |
|---|---|
| `--width=`, `--height=` | Output size (numbers), in `--unit`. |
| `--unit=` | `px` (default), `mm`, `cm`, `in`, `pt`, `pc`. |
| `--dpi=` | Raster DPI for physical units (default 300). |
| `--bleed=<dim>`, `--marks=<list>` | Print bleed and marks (`crop`, `reg`, `bleed`, `bars`, `prov`). |
| `--press-profile=<cond>` | CMYK press condition (`fogra39`, `fogra51`, `swop`, `gracol`), named in the PDF's output intent. `--profile` is its alias. |
| `--spots=process` | Print the design system's spot inks with the four process inks, as `_spots=process` does on a link. Any other value is a usage error. |
| `--finish=foil:dark:50` | Add a finish plate to a Print PDF, worked out from the artwork, as `_finish=` does on a link: `<kind>[:<from>[:<threshold>[:<hex>]]]`. A value that does not read is a usage error. A tool with an input of its own called `finish` takes the plate as `--_finish=`. |
| `--depth=8\|16\|float`, `--hdr=1` | Bits per channel, and the HDR view transform. A float format over an 8-bit render is refused (exit `4`). With `--hdr=1`, **PNG** is written at 16 bits in Rec.2100 PQ (`--depth=8` is answered rather than obeyed, because 8-bit PQ bands in the shadows) and **JPG** as an ISO 21496-1 gain-map file, an ordinary SDR JPEG that older viewers show unchanged. Both are encoded in this shell, so they match an app export byte for byte, and an `<svg>`-based tool writes a gain-map JPEG with no browser. `avif`, `tiff` and 10-bit `mp4`/`webm` go to the paint tier. `webp` stays 8-bit SDR everywhere. `--hdr` with `--durable` exits `3` (`HDR_DURABLE_UNAVAILABLE`), because the durable mark needs the browser's encoder. |
| `--lang=<code>` | Content language (`de`, `ja`, `ar`, …). |
:::

::: details Provenance and rights
| Flag | Meaning |
|---|---|
| `--c2pa[=7\|30\|90\|365]` | Content Credentials, signed with an on-device certificate of that lifetime in days (default 30). **On by default**; `--c2pa=off` opts out, and an SVG that inlines credentialed artwork loses that artwork's credential too, so the file reads as holding none. Sign with your own identity with `--sign-key`/`--sign-cert` ([Signing from the terminal](/info/cli-signing.html)). |
| `--imprint` | The Lolly Imprint pixel watermark. **On by default** for `png`, `jpg`, `webp`, `avif`, `tiff`, `bmp`, `jxl`, `jxl-lossless`, `pdf`, `pdf-cmyk` and `pptx`; `--imprint=0` opts out. In `pdf`, `pdf-cmyk` and `pptx` the mark rides only the raster images the file embeds, so a page of text and shapes carries none. On a browser-free PNG the CLI embeds the mark itself. A render too small to carry a detectable mark says so and is written unmarked. |
| `--no-provenance` | No credential, no Imprint, no durable mark: the switch for byte-identical output. Combining it with an explicit `--c2pa`, `--imprint` or `--durable` is a usage error. |
| `--no-madewith` | Leave out the [design-system record](/info/exporting.html#the-design-system-record): the design system, version and colourway in the metadata and credential, the brand page address when its publisher opted in, and the colourway beside the tool in the description. **On by default**; `--_madewith=0` is the same switch. The record holds no timestamp, so `--no-provenance` leaves it alone. |
| `--rights=private` | This render stays private, so no delivery claim is recorded. The **Rights** block still prints what the placed sources ask for, but a choice that only matters once a file is shared is not owed, and the run exits `0`. There is no flag for ignoring a licence condition. |
| `--durable=1` | The opt-in durable (TrustMark-format) mark. **Off** by default: it is a neural encode and needs the encoder model on this machine. |
| `--password=<pw>`, `--password-stdin` | An open password for a rendered `pdf` or `zip`. `--password` is visible in `ps`, so prefer `--password-stdin`; giving both is an error. It is 40-bit RC4 on a PDF and ZipCrypto on a ZIP: a deterrent, not protection for confidential files. The CLI reads the finished file back, and writes nothing if the file is not locked. Any other format, a `pdf` with `--bleed` or `--marks`, a `pdf` password beyond plain ASCII and a utility that does not lock its file all exit `4` with no file. A locked render always takes the Chromium renderer, and `LOLLY_RENDERER=desktop` refuses one, because the desktop renderer has no private way to take a password. |
:::

::: details Video and timeline flags
| Flag | Meaning |
|---|---|
| `--fps=<n>`, `--seconds=<s>`, `--wait=<s>`, `--codec=h264\|hevc\|vp9\|av1`, `--vq=smaller\|balanced\|best` | Clip controls for `mp4`, `webm`, `gif`, `apng` and `webp-anim`, as the URL parameters of the same names ([URL Mode](/info/url-mode.html)). |
| `--cuts=<n>`, `--sampletimes=<s,…>` | Stills from a timed composition, as a ZIP or one paged PDF ([Review a timed composition](#review-a-timed-composition)). |
| `--seqrange=<a,b>`, `--motionblur=<n,deg>` | A range of a Lolly Design movie, and subframe motion blur. |
| `--s=<slide>` | One slide or frame of a Lolly Design document, by 1-based number or frame id. |
:::

::: details Links, design systems and data
| Flag | Meaning |
|---|---|
| `--share`, `--link` | Print a `lolly.tools` link for these inputs instead of rendering. |
| `--z=<token>` | Expand a packed link token into the inputs it holds. |
| `--zx=<token>`, `--link-password=<pw>` | A password-protected link's state, and its password. A missing or wrong password exits `6`, never a render of the tool's defaults. |
| `--themes=<a,b\|all>` | Export once per theme, to `<stem>-<theme>.<ext>` beside `--output` ([One document, every theme](/info/cli-decks.html#one-document-every-theme)). |
| `--designv=<slug\|latest>` | The design-system version to render against ([URL parameters](/info/url-parameters.html)). |
| `--emoji=<set@version>`, `--emojifx=<treatment>`, `--emojistyle=<json>` | The emoji set, its brand treatment and an exact style snapshot ([URL parameters](/info/url-parameters.html)). |
| `--user-profile=<file.json>` | A user-profile JSON file that pre-fills `bindToProfile` inputs. A path that cannot be read or parsed exits `2`. |
| `--<inputId>-data=<file>` | Fill an input from CSV, TSV, JSON, Markdown or `.xlsx`: rows into a `blocks` input, a `table` (first row as headings) or a `text`/`longtext` field. `--<inputId>-sheet=<name\|index>` picks a sheet; without it the first is read, and the CLI says so. A path in a picture column of the rows is read from disk. |
| `--<inputId>-file=<picture>` | Add one row with this picture to a list that takes dropped pictures, such as Lolly Logo Wall's `--logos-file`. Repeat it for more; `-` reads the picture from stdin ([Pictures into a list](#pictures-into-a-list)). |
| `--<inputId>-files=<paths\|->` | Add one row for each path in a file, one path per line; `-` reads the list from stdin. |
| `--<inputId>-from=<address\|folder>` | Add one row with the current logo from a published brand page, and report what the page says about use. Repeat it for more pages. A link cannot set this flag. |
| `--<inputId>-surface=light\|dark` | The surface the logo from a brand page is for. Without it, a literal `--background` colour decides, and otherwise the logo for a light surface is used. |
| `<picture>…` after the tool id | The same rows, for a tool with exactly one such list. |
| `--verify` | For an on-device utility, print one line per file once its export checks ran. A failed check writes nothing and exits `1`. |
| `--tier-b-debug` | Keep the headless page's logs and write them beside the output on failure ([When the browser tier fails](#when-the-browser-tier-fails-ask-it-why-tier-b-debug)). |
:::
