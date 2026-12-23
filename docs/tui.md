# TUI

The TUI (text user interface) is Lolly in your terminal: browse tools, fill in inputs, save projects, edit your profile and export files from the keyboard, without a browser. The TUI uses the same engine and render path as the web app and the CLI, so its files match theirs.

From a checkout:

```bash
pnpm run tui
```

For an accessible terminal renderer, use `lolly tui --screen-reader` (or `INK_SCREEN_READER=true`). This mode keeps the normal terminal buffer and uses Ink's screen-reader output. Plain `lolly list`, `describe`, `projects` and `--json` also suit linear workflows.

With a standalone `lolly` binary, `lolly tui` and `lolly-tui` both start the TUI. [Install](/info/cli.html#install) gives the two ways to get the command.

The TUI takes over the whole screen, like `vim` or `htop`, and restores your terminal when you quit.

::: note Needs an interactive terminal
The TUI needs an interactive terminal (a TTY). With its output piped, the TUI says so and stops.
:::

::: figure tui-start
The first time it runs, the TUI opens on Start. Every later session opens on Tools, with the five views on the number keys.
:::

**Start** offers five choices: **Make a QR code**, **One colour**, **Bring a file**, **Mix resources** and **Explore tools first**. Pick one with its number or `Enter`. None of them is a required step. None is required.

<!--i:eti-keyboard-->
## A first session

::: timeline
- <!--i:search--> **Find a tool.** On Tools, press `/` and type part of its name.
- <!--i:document--> **Open the tool.** `Enter` opens the tool view, with an **Inputs** panel beside an **Export** panel.
- <!--i:pentool--> **Fill it in.** `j` and `k` move between inputs, and `Enter` or `e` edits one.
- <!--i:sliders--> **Choose the file.** `Tab` switches to the Export panel, where you set the format, size and folder.
- <!--i:download--> **Export.** `x` writes the file, to your Desktop by default. `s` saves the session to Projects.
:::

Every view moves with `hjkl` or the arrow keys, opens with `Enter` and goes back with `Esc`.

<!--i:eti-grid-->
## The five views

Switch views with the number keys: **1** Tools, **2** Projects, **3** Profile, **4** Assets and **5** System. The layout follows the web app's. A narrow terminal stacks the two-pane tool view into one column, as the web app does on a phone.

**Tools** (`1`) is a card grid of every tool, with search, favourites, sorting and category filters. You can also open a pasted `lolly.tools` link already configured. A link says what to draw, never which files to read: a link whose inputs point at a file on this computer is refused and nothing opens. You can also import a PDF or `.ai` file from disk and review its page and fidelity warnings before saving. Saved `.lolly` and exported project JSON files open here too; documents carrying media or fonts need the web or desktop import. The TUI hides only the tools that need a live device the headless browser cannot open, such as microphone and camera recording.

**Projects** (`2`) holds your saved sessions in nested folders. Create folders, move sessions into them, open or delete sessions and [batch](#batch) them into one `.zip`.

**Profile** (`3`) edits the details tools fill in for you (`bindToProfile`): name, email, phone and company. It also holds **Embed my details in exports**, the opt-in that puts your name and contact details into an export's provenance, and **Trust anchors**, the PEM certificate files the Content Credentials report trusts. Its two actions back up and render everything, and check a file's Content Credentials on the device.

**Assets** (`4`) browses every asset. Favourite or hide one, or export it to any format through the `asset-export` tool. Press `o` to open a folder on this computer in the same list: photos show their size and date taken, 3D files their millimetres and fonts their typeface. Lolly reads the folder where it is and changes nothing.

**System** (`5`) is the terminal's design system: start from one colour, bring a token file or `.lolly`, add resources, export a `.lolly` and switch systems. Its token inspector shows one choice per theme group, the issues, a searchable token list and, for one token, its trace through the tokens it reads and the tokens that read it back. See [Inspecting and reviewing design tokens](/info/token-workflows.html).

::: details Keys in each view
| View | Key | Does |
|---|---|---|
| Tools | `/` | Search |
| Tools | `?` / `:` | Find a local models, conversion, learning or compose workflow |
| Tools | `Enter` | Open the selected tool |
| Tools | `u` | Open a pasted `lolly.tools` link, already configured |
| Tools | `i` | Import a PDF or `.ai` as a Lolly Design session |
| Tools | `f` / `F` | Favourite a tool / show only favourites |
| Tools | `o` / `c` | Cycle the sort / the category filter |
| Tools | `p` / `r` | Open Prepare for sharing / Lolly Rebrand |
| Projects | `n` / `m` | New folder / move a session into a folder |
| Projects | `e` | Export a whole folder |
| Projects | `Space`, then `b` | Tick sessions, then batch the selection |
| Projects | `c` | Run a CSV batch |
| Profile | `b` | Back up and render everything |
| Profile | `v` | Check a file's Content Credentials |
| Assets | `f` / `d` / `e` | Favourite / hide / export an asset |
| Assets | `o` / `s` | Open a folder / change its order |
| System | `c` / `i` / `a` | Start from one colour / bring a token file or `.lolly` / add resources |
| System | `e` / `u` | Export a `.lolly` / switch systems |
| System | `t` | Inspect tokens: `g` picks a group, `o` steps its choice as a preview, `Enter` traces a token |
| System | `s` / `y` | Review the previewed choices / store them on the active terminal system |
:::

### The tool view

The tool view has an **Inputs** panel, an **Export** panel and a preview. Every input type the engine models is editable from the keyboard: text, numbers, booleans and selects; repeating **`blocks`** (drill into a block, its rows and its fields to add, delete, reorder and nest); **`file`** inputs, where you give a path and the bytes are read locally for on-device utilities such as `strip-data`; and **`asset`** inputs, with a catalog picker on `Enter` or a typed id such as `lolly/logo/primary` or a pasted `lolly.tools` tool link, resolved to an embedded render.

`i` on a `blocks` input imports its rows from a CSV or JSON file, and on a table from a CSV, TSV or Markdown file. A picture column in that file, such as a logo wall's logos, takes paths, catalog ids or links. A path is tried from the working folder, then from the file's folder. The status line counts any picture not found. A path to a file that is not a picture refuses the whole import.

::: details Keys in the tool view
| Key | Does |
|---|---|
| `Tab` | Switch between the Inputs and Export panels |
| `j` / `k` | Move between inputs |
| `Enter` / `e` | Edit the selected input |
| `Space` | Toggle a boolean |
| `←` / `→` | Cycle a select, or step a number slider |
| `x` | Export |
| `s` | Save; update the opened project |
| `S` | Save as a new project |
| `?` / `:` | Find a tool action, document theme, diagnostics, CLI recipe or external editor |
| `y` | Print or copy a share link |
| `u` / `r` | Undo / redo |
| `p` | Show or hide the preview |
| `i` | Import rows into a `blocks` input or a table from a file |
:::

**The preview.** For a design tool the preview is opt-in (`p`). The TUI rasterises the tool's SVG and draws a truecolor half-block image in the terminal cells, with no external image protocol. For a utility the preview is the main pane and appears on its own, even on a narrow terminal:

- a **text or interactive** utility (`color-palette`, `text-helper`, …) shows its rendered content as terminal text. The TUI turns the rendered page into structured, coloured lines, with headings, tabs, buttons and colour swatches drawn as blocks in their colour from the tool's own CSS;
- a **file transform** (`strip-data`, `pages`) shows a result summary with the size before and after;
- **`url-shot`** shows its capture settings: URL, size, crop and recolour.

### Saving, sharing and actions

::: note Needs Lolly 1.2.0
These actions arrived in Lolly 1.2.0. A packaged TUI from an earlier release does not have them.
:::

**Saving.** In an opened project, `s` updates its saved slot and `S` makes a copy. Leaving with changed
inputs or export settings asks you to save or discard. If another app changed the record,
reopen that record or use Save as. Export passwords stay out of saved and share queries.
A password-locked `pdf` or `zip` is read back before it is written. A password on any other
format, or on a `pdf` with bleed or print marks, writes no file, and the status line says why.
Loaded binary file inputs cannot be saved as JSON projects here. Use the original
file path with the CLI, or export the transformed result. This avoids expanding bytes
into broken JSON.

**Links.** An encrypted link asks for a masked password before the tool mounts. Sharing personal
fields asks you to review them; leaving them out is the default. A generated share link is
shown on screen and is not written to a file automatically.

**The action palette.** The `?` action palette offers document colourways, help, renderer readiness and logs.
The terminal's light, dark or default appearance is separate from the document's colours. The active system supplies the accent, and a document's colourway follows you into its tool view. A compact strip shows the brand and choices, and each colourway row shows its lead colour before you choose. A low-contrast accent keeps its hue and adjusts its lightness for the terminal backdrop. Choose light or dark appearance when the automatic backdrop guess is wrong for your terminal. Brand accents can be turned off from the action palette.

The palette action lists exact colour values and can copy them as JSON. This terminal styling changes no authored colours. `NO_COLOR` removes UI colour and keeps the brand/colourway names. A private Bash/Zsh CLI recipe keeps values on stdin.

**External editing.** The TUI opens `VISUAL` or `EDITOR`, validates the returned JSON and shows
the changes before applying them. On Windows, the editor setting takes an executable path.

<!--i:eti-search-->
## Local workflows

Press `?` from Tools to search terminal workflows: installed models, file inspection/conversion, document checks, learning checks/builds and slide composition. Fill in the paths, review the command, then press Enter to run. Commands run in a separate process, and their full JSON results scroll. `c` cancels a running operation. No model downloads start from this screen.

<a id="prepare-rebrand-and-import"></a>
<!--i:eti-refresh-->
## Prepare, Lolly Rebrand and import

From Tools, `p` opens **Prepare for sharing**. It inspects files for hidden data and personal values, lets you choose replacements and saves cleaned copies on the device (see [Lolly Utilities](/info/utilities.html)). `r` opens **Lolly Rebrand**, which reads a `.pptx` or `.pdf` deck, shows the plan as a checklist where you keep, replace or remove each item, then compiles the result to a folder (see [Rebrand a deck](/info/rebrand.html)).

<!--i:eti-download-->
## Export

The Export panel has **Format · Width · Height · Unit · DPI · Filename · Folder · Design system · C2PA · Imprint · Durable · Password · Bleed · Print marks · Press profile · Spot inks**, and works out the output path. Exports go to `~/Desktop` by default; you can change the folder per export.

- **Design system** shows the exact words the export will record about its [design system and colourway](/info/exporting.html#the-design-system-record) in the chosen format, or says when the format carries no metadata. Cycle it to `off` to leave the record out.
- **C2PA** adds a [Content Credential](/info/exporting.html) and sets its certificate lifetime. At `off` the file holds none, on every format, and an SVG that inlines credentialed artwork loses that artwork's credential too.
- **Imprint** adds the pixel watermark; it reads `no pixels to mark` on a vector or data format.
- **Durable** adds the opt-in neural credential on the raster formats.
- **Password** locks a rendered PDF or zip.
- **Spot inks** prints a design system's spot inks with the four process inks in a CMYK export, as `--spots=process` does on the CLI ([Preflight an export](/info/cli-automation.html#preflight-an-export-lolly-preflight)). A finish keeps its own plate. Off by default.

**C2PA** and **Imprint** start on, as in the app and the CLI, and the same tool declarations turn them off: a tool that sets `render.c2pa:false`, and any on-device privacy utility, opens with both off and keeps them off. All three surfaces read one policy in the engine. **Durable** starts off because it is a neural encode and a model download. Turn both C2PA and Imprint off for byte-reproducible output. The terminal exports through the same engine path, so the measured cost of leaving them on in [what provenance costs](/info/cli-automation.html#what-provenance-costs) applies here.

### What it can render

The TUI picks one of two tiers per format and shares the CLI's renderer selection. [What the CLI can render](/info/cli-rendering.html#what-the-cli-can-render) has the full list:

- **No browser needed:** SVG and the other vector formats, the data formats and a Lolly Design document's Lottie, IDML and Premiere XML exports. Also a PNG or JPEG XL from a tool that draws in SVG, which the TUI rasterises with resvg, Imprint included. A PNG that asks for the Durable mark, bleed or printer's marks still goes to the browser tier.
- **The browser tier**, on demand: the other raster formats, PDF, video, live-URL capture and TXT. TXT is the rendered page as plain text, so the page must be laid out first. A scoped headless Chromium drives a built copy of the web app, so the bytes match a download from the app. The browser launches only when you first export one of these formats. When a Lolly desktop app is running or installed, the TUI renders through the app and needs no Chromium.

Set the browser tier up once:

```bash
pnpm run install:browser   # downloads Chromium into .browsers at the repo root
                          # (an existing services/mcp/.browsers install, or PLAYWRIGHT_BROWSERS_PATH, is reused instead;
                          #  LOLLY_BROWSER_CHANNEL=chrome uses an installed Chrome and downloads nothing)
pnpm run build:web         # a built web shell for full-fidelity raster/pdf/video
```

Without Chromium or the built shell, those formats fail with a one-line message giving the command to run. The TUI does not switch to another format; choose HTML yourself if you want an HTML file. SVG and the data formats never need either.

<a id="url-screenshot-url-shot-in-the-terminal"></a>
::: details Lolly URL Screenshot (`url-shot`) in the terminal
`url-shot` captures a live web page on the browser tier, pointing Chromium at the URL:

- **Formats:** **PNG / JPG** (a screenshot), **PDF** (a vector print with selectable text, crisp at any zoom) and **SVG** (the high-DPI shot in a scalable container).
- **Crop:** trim in from each edge (top, right, bottom, left) as a 0–0.9 fraction.
- **Recolour:** recolour the page before capture: invert, grayscale, sepia, a hue shift or a **tint** in a colour you choose.
- The scroll-depth, settle-delay and custom-CSS controls.

The crop and recolour controls are ordinary tool inputs, edited from the keyboard. The desktop app's capture also crops and recolours, and its vector capture produces a true vector SVG.
:::

<!--i:eti-layers-->
## Batch

Press `b` from Tools for the production queue. Choose a CSV/TSV, review planned paths and renderer dependencies, exclude rows with Space, then preflight (`p`) or run/resume (`r`). Press `v` for the selected row's full plan and findings; `j`/`k` scroll and `Esc` returns to the queue. `c` cancels a running job. A changed source invalidates the reviewed plan. Receipts are shared with the CLI production runner.

The Projects export menu also makes one zip on your Desktop, optionally password-locked, from any of three sources:

- a **Projects folder** and everything under it (`e`);
- a **ticked selection** of saved sessions across folders (`Space` to tick, `b` to run);
- a **CSV or TSV file** (`c`), in the same row format the CLI's `batch` subcommand reads: a `toolId` column, optional per-row `format`, `width`, `height`, `unit` and `dpi`, plus a column per input.

::: note Batch files carry no design-system record
A batch shows no **Design system** row, so its files carry no [design-system record](/info/exporting.html#the-design-system-record). Neither does the Profile view's render-everything zip. To record the design system, export one file from the tool view.
:::

The Profile view's **back up and render everything** (`b`) writes two zips, with a live progress panel: a portable data backup and every saved project rendered. Both go to your Desktop, or to your home directory if there is no Desktop folder.

The dependency report in Actions is separate from content preflight. An installed
renderer does not guarantee that every document will render.

<!--i:eti-folder-shared-->
## Where your work is saved

A CLI render saves no session. The TUI keeps saved sessions, project folders and your profile on disk, in the same directory as the desktop app and the CLI, chosen in this order:

1. `$LOLLY_STATE_DIR`, when you set one.
2. `$LOLLY_TUI_DIR`, the old name for the same setting. It still works and prints a one-line note pointing you to `LOLLY_STATE_DIR`.
3. The desktop app's own data directory, when the app is installed: `~/Library/Application Support/tools.lolly.Desktop` on macOS, `$XDG_DATA_HOME/tools.lolly.Desktop` (or `~/.local/share/...`) on Linux and `%APPDATA%\tools.lolly.Desktop` on Windows.
4. `~/.lolly`.

Saved projects live in `saved-state/<slot>.json`, in the record the desktop app writes. A project saved in the app appears in the terminal's Projects list, and a project saved here opens in the app. Each record keeps two parts of its state: the tool's serialised URL state, which reopens through the parser the web app and the CLI use, and the resolved input values, which a session saved in the app carries.

Projects the TUI saved before this layout sat in `sessions/<slot>.json`. The first time you open Projects, they are copied into the shared layout with their names and dates. The old files stay where they were, and a marker next to the new files stops the copy running twice.

Project folders and your profile stay in terminal-only files in the same directory, `folders.json` and `profile.json`. The app keeps both in its browser database, so nothing on disk is shared yet.

<!--i:eti-help-->
## TUI or CLI?

The TUI is the CLI's host under an interactive transport. It reuses the CLI's headless DOM (jsdom), filesystem asset access and export path unchanged. The one difference: the TUI owns the screen, so log output goes to an in-app buffer instead of stdout.

|  | [CLI](/info/cli.html) | TUI |
|---|---|---|
| Shape | One-shot command | Interactive full-screen app |
| Best for | Scripts, CI, pipelines, batch fan-out | Exploring tools, hand-tuning inputs, quick one-offs |
| Input | `--flag=value` arguments | Keyboard, in place |
| Engine and output | Same engine, same bytes | Same engine, same bytes |
| State | Design systems and explicit `projects` access to saved sessions on disk | Sessions, folders, profile and design systems on disk (see [Where your work is saved](#where-your-work-is-saved)) |

If you can express a job as a URL, prefer the CLI: it is reproducible and pipeable. Use the TUI to see and adjust a tool as in the web app, from a terminal.

<!--i:eti-link-->
## Related

- [CLI](/info/cli.html): the one-shot, scriptable counterpart.
- [URL Mode](/info/url-mode.html): the parameter model both terminal shells share with the web app.
- [Export a file](/info/exporting.html): what each format is for and which shells produce each one.
- [Lolly architecture](/info/overview.html): how the shells sit on top of one shared engine.
