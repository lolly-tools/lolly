# Publish and localize a tool

Once a tool works on your machine, you can try it on any Lolly from a zip, test its hooks without a browser, send it as a file, publish it to a catalog and translate its labels. Pick the route by who should receive the tool and what they may change.

::: cols
## A tool with your rules

[Share with rules](/info/create-a-tool.html) turns a Lolly Design document into a portable `.lolly` tool. Recipients change only the inputs you approved. The tool is compiled for you. Its fonts and images travel inside the file.

## An editable starting point

In a [Lolly Design](/info/using.html) document, choose **Save**, then **Save as a template**. The template joins that tool's **New from template** chooser on your device, with no `tool.json`, catalog build or Git. A template holds starting values for a tool people already have. Recipients can edit the whole design. Share the template as a `.lolly` file, or ship it with the tool as [Templates people save](/info/tool-starters.html#templates-people-save) describes.

## Your own tool, as a file

Zip your tool folder, or download a `.lolly` that includes the tool. The recipient's device runs your `hooks.js` after they accept the **Trust this tool?** prompt.

## A shared catalog

Add the folder to a catalog that many people sync, such as this repository's `community/`. An organisation can run the catalog as a Git repository with review and an audit trail. This is optional.
:::

<!--i:eti-upload-->
## Try it without the monorepo

To run a tool you wrote without the full clone, zip the tool folder and drop the zip on [lolly.tools](https://lolly.tools) or any Lolly instance. Choose **Install this tool** in the drop sheet. The tool installs on that device and opens. You can zip the folder or its contents: a single top-level folder is stripped. Nothing is uploaded. The zip is read in the page, and the files go to the same device-local store a `.lolly`'s carried tool uses.

::: warning Read a stranger's tool before you trust it
Your `hooks.js` is executable code, so the install asks the same **Trust this tool?** question a `.lolly` asks.
:::

Drop an edited zip again and Lolly offers to replace your copy. Use this loop while you iterate. An installed tool never replaces a catalogue tool, so an id the catalogue already lists is refused. Give your tool its own id.

<!--i:eti-flask-->
## Test hooks without a browser

From the command line, `lolly tool check <folder>` reads the manifest, the template and the hooks and draws the tool at its defaults and at each example. `lolly tool pack <folder>` then writes the folder as one `.lolly` ([Agents make tools](/info/agents-make-tools.html)).

Install the tool-author SDK from npm:

```bash
npm i -D @lolly-tools/core
```

It exports `createMockHost`, an in-memory host bridge a plain node test can drive; `validateTool`, the same manifest check the catalog CI runs; and the `HostV1` types for your editor. It depends only on `ajv`, so nothing else from the platform comes along. It depends only on `ajv`. The package's [README on npm](https://www.npmjs.com/package/@lolly-tools/core) walks a four-file tool through a test.

<!--i:eti-file-->
## Sharing a tool without a catalog (`.lolly`)

Open the tool, choose **Share → Download .lolly** and tick **Include the tool**. The file then carries `tool.json`, `template.html`, `styles.css`, `hooks.js`, `icon.svg`, the sibling text templates its formats need and the translation file for the active language, beside the design, so it opens on a device that has never seen the tool. The box arrives ticked for any tool the deployment's signed catalog does not list. That covers anything you just wrote and every tool on a build that signs nothing.

A tool made with [Share with rules](/info/create-a-tool.html) packages its checked fonts and images automatically. For a hand-written tool, review the share dialog's file list and dependency warnings before you send the file.

**The recipient's consent is what stands between your `hooks.js` and their device.** On import Lolly asks **Trust this tool?** The prompt shows the tool, shows you as its author when the file has your details and says that opening the file runs the tool's own code on their device. **Trust & install** accepts. For a file that carries a saved design, declining leaves that design in Projects until they have the tool. A standalone rules tool is installed only after consent. Two things to write for:

- **Classic `hooks.js` only.** Write hooks as a classic script, not an ES module. The manifest cannot declare module hooks, and install refuses them.
- **Integrity is not authorship.** Package checksums prove the bytes arrived intact, not who wrote them. The recipient decides on trust, the loader validates the manifest and sideloaded hooks run in the strict isolated executor. Keep shared hooks small enough to review.

[Sharing your work](/info/using.html#sharing-your-work) describes the same file from the recipient's side. The [Threat Model](/info/threat-model.html) lists this trust boundary.

<!--i:eti-package-->
## Publish to a catalog

A catalog is the shared library people's Lolly syncs from. To add a hand-written tool to one:

::: timeline
- <!--i:folder--> **Place the folder.** A brand-neutral tool goes under `community/<tool-id>/`. A tool for one brand goes in that brand pack's `tools/` directory.
- <!--i:convert--> **Rebuild the index.** Run `pnpm run build:catalog:all`. It regenerates each profile's `catalog/tools/index.json` from the manifests and refreshes asset checksums. The index is generated, so never edit it by hand.
- <!--i:check--> **Validate.** Run `pnpm run validate:catalog:all` to confirm every profile's catalog is consistent.
- <!--i:upload--> **Build and deploy the catalog.** The app picks up the catalog on its next start.
:::

While you work, `pnpm run dev:web` serves the app locally with your tool in the gallery.

To contribute a tool to Lolly itself, open a pull request against [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly) with your tool directory under `community/<tool-id>/`. Run `pnpm run ci:local` before you push. It runs the pull-request CI checks on your machine. `--changed` runs only the checks your change touches.

### For an organisation using Lolly Work

The manifest and template stay the portable source. Optional **Lolly Work** adds organisation permissions and input policies around the tools an instance offers, plus a shared asset catalog with uploads, federation and review workflows. Installing a portable tool on your own device does not publish it to every member or grant access to organisation content. On an instance that allows it, a saved template's menu also offers **Submit to** the workspace catalog.

Coordinate pack publication with the instance operator. [Configuration](/info/configuration.html#organisation-policy-with-lolly-work) and the Lolly Work pages [Catalog and content](/info/work-catalog.html) and [Policy and governance](/info/work-governance.html) describe the controls.

<!--i:eti-globe-->
## Localizing a tool

A tool's words live in the manifest, in English by default. To translate them, add an `i18n/<lang>.json` file: a sparse, flat overlay of only the strings a translator touched, keyed by dotted paths.

```jsonc
// community/your-tool-id/i18n/de.json
{
  "name": "…",
  "description": "…",
  "inputs.headline.label": "…",
  "inputs.headline.help": "…",
  "inputs.size.options.a4": "…"
}
```

With `?lang=de`, the sidebar's labels, help text and select options come from the file. The tool's code is unchanged.

![The Certificate tool in German: the labels and help on the left and a finished certificate on the right](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3Flang%3Dde%26language%3Dde%26certKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DB%25C3%25BChnenteam%252C%2520Form%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestivalleitung%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spring%2522%257D&width=1240&height=800&dpi=192&waitMs=2200&walker=1&format=svg&dark=1&waitSelector=%23tool-inputs%20.input-row&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&filename=auth-tool-localized)

A language can come from the reserved `lang` URL or CLI parameter or the person's profile language. The engine then fetches the matching `i18n/<lang>.json`, if there is one, and merges the file onto the manifest **before any shell or the input model reads the manifest**. One overlay point serves every shell: web, CLI and TUI. A missing file, key or valid JSON falls back to the manifest's English, so a translation gap never stops a tool loading. `validate:catalog` checks the keys, catching typos at build time.

::: details Which strings a translation file can hold
`name`, `description`, `a11yLabel` and `featured.blurb`. For each input: `label`, `help`, `notice`, `placeholder`, `section`, `suffix`, `options.<value>`, `addMenu.label`, `tableEditor.title` and `tableEditor.fields.<key>.label`, with block and vector fields as `inputs.<id>.fields.<fieldId>.…`. And the walkthrough: `guide.title`, plus `guide.tracks.<id>.label`, `.note` and `.steps.<index>`.
:::

- **Prefill the person's language.** An input can declare `bindToProfile: "lang"` to start from the active language, as a short code such as `en`, `de` or `ar`.
- **Right-to-left.** Arabic and other right-to-left languages mirror the interface, and the shell sets the document direction from the active language. Write your template and CSS to mirror too: prefer logical properties and `[dir]`-aware rules to fixed left and right. Exports follow the direction the browser resolved, from `dir` on the element or an ancestor, `dir="auto"` or CSS `direction`. A right-to-left line keeps its order and its right edge in SVG. In a native `<svg>` template, `text-anchor="start"` in right-to-left text means the right edge, on the page and in the file.

<!--i:eti-hammer-->
## Example tools

Every tool below is in `community/`, so you can open it in Lolly and read it in the repository.

- `color-palette` - simple `color`, `select`, `number`, `boolean` and `text` inputs, with `onInit` and `onInput` working out the palette. It is the tool shown on [Tool inputs](/info/tool-inputs.html).
- `qr-code` - `hooks.js` with `onInit`, `onInput` and `beforeExport` to encode the QR matrix.
- `multi-page-pdf` - a form with `longtext`, `select` and `asset` inputs, using `allowUpload: true` for the person's image library.
- `meeting-planner` - a `blocks` input for repeating rows, `onInit` and `onInput` shaping and an ICS data export.
- `deck-studio` - advanced `blocks`: a typed `addMenu` with `showFor` and `multilineFor` for rows of different kinds.
- `wayfinding-signage` - `blocks` rows whose label text shrinks to fit or shows a sponsor image, and a `size` select that sets the print page size; CMYK export.
- `wordmark` - a hook shapes the text into one vector `<path>` through `host.text.toPath`, for true vector SVG with no font installed.
- `lottie-digi-ad` - video and GIF output with `render.video` timing.
- `battlecards` (in the `community` folder, not listed on lolly.tools) - `render.paginate`: one card per row of a pasted table.
- `strip-data` - an on-device utility with a `file` input and an `exportFile` hook.
