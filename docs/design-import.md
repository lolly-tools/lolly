# Import a design

**Import a design** opens a file from another design app in Lolly Design as editable layers: text stays text, shapes stay shapes and pictures go into **My images**. The file is read on your device and nothing is uploaded.

In [Lolly Design](/info/design.html), open the **Lolly menu** (the Lolly mark), choose **Import a design**, pick how the file arrives under **Import as**, then choose the file.

::: cols
## Replace the board
The default. One page replaces the board and the artboard takes the file's frame size. A multi-page PDF or deck asks which page; an InDesign file opens its first spread.
## As artboards
Every page or slide becomes an editable artboard.
## As timed scenes
Every frame becomes a scene on the timeline, for timing, music and a voiceover (see [Make it a video](#make-it-a-video)).
:::

![Lolly Design with a poster on the canvas. The Lolly menu is the first button in the toolbar on the left](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-image-upload-->
## What comes in from each app

| File | From | What comes in |
|---|---|---|
| **`.fig`** | Figma: *File → Save local copy* | Decoded in the browser, with no Figma account, plugin or API key. |
| **`.penpot`** or **`.zip`** | Penpot's export | Boards, layers, pages and groups; a native `.penpot` file also keeps its layouts (see [Penpot layouts](#penpot-layouts-kept-or-fixed)). |
| **`.ai`** or **`.pdf`** | Illustrator, saved with the default *PDF-compatible* option, or any PDF | Vector paint, text and images read straight from the page. |
| **`.idml`** | InDesign: *File → Export → InDesign Markup* | Every spread and its margins, as artboards or scenes. |
| **`.indd`** or **`.indt`** | InDesign, saved as a document or a template (a preview) | Converted to IDML on your device, then read like an `.idml` (see [InDesign files](#indesign-files)). |
| **`.dxf`** | AutoCAD, or any CAD or floor-plan program that saves DXF | Layers become groups of line and curve paths, with text as text boxes (see [DXF drawings](#dxf-drawings-and-floor-plans)). |
| **`.af`**, **`.afdesign`**, **`.afphoto`**, **`.afpub`** or **`.aftemplate`** | Affinity, saved as a document or a template | Artboards or pages become frames; shapes, curves, text and pictures become editable layers (see [Affinity files](#affinity-files)). |
| **`.json`** | A Bannerbear V5 image template, as `GET /v5/image_templates/{uid}` returns it | Text, rectangles, circles and image containers become editable layers. SVG shapes become plain boxes, and pictures are listed rather than fetched (see [Bannerbear templates](#bannerbear-templates)). |
| **`.psd`** or **`.psb`** | Photoshop | Text, shapes and paths stay editable; other layers come in as pictures in place (see [Photoshop files](#photoshop-files)). |
| **`.pptx`** | PowerPoint | One slide on the board (a longer deck asks which), or every slide as an artboard or a timed scene. |
| **`.xml`** | Premiere (Final Cut Pro 7 XML), or a Lolly XML + media ZIP | Choose **Replace the board**; the clips open in Sequence (see [Premiere XML exchange](/info/sequence-editor.html#premiere-xml-exchange)). |
| **`.edl`**, **`.otio`** or **`.fcpxml`** | A CMX 3600 EDL, OpenTimelineIO, or Final Cut Pro X XML (1.8 to 1.11) | Choose **Replace the board**; the clips open in Sequence and the import report lists anything not applied (see [EDL, OpenTimelineIO and FCPXML exchange](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)). |
| **`.svg`** | Any app, including Figma and Penpot SVG exports | For editable text from a Figma SVG, untick *Outline text* in Figma's export dialog. |

Almost any design app can export SVG, so SVG is the widest way in. [Rebrand a deck](/info/rebrand.html) moves a PowerPoint deck onto your design system. [Formats](/info/formats.html#bringing-files-in) lists the other ways in.

<!--i:eti-file-->
## InDesign files

A native `.indd` or `.indt` is converted to IDML on your device with a bundled WebAssembly module, then read like an exported `.idml`. InDesign is not needed. The converter reads files saved by InDesign 2.0 and later.

In the web app the conversion runs in the background and has a **Cancel** button.

::: note InDesign import is a preview
The converter does not yet write every attribute InDesign writes. Spacing, styles and effects can differ from InDesign. The import report says so and lists the converter's warnings. When the result matters, export an `.idml` from InDesign and import that instead.
:::

The converter was written from sample files, not from Adobe's documentation. Its [source and caveats](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils) are published beside the module.

::: details InDesign limits and the command line
The file can be up to 128 MB, the converted package up to 128 MB and the converter's memory 1 GB. A file over a limit, an InDesign 1.x file, a file cut short and a file that is not an InDesign document each stop with a plain message. In the command line, `lolly adobe indd document.indd --output=document.idml` writes the package and prints the converter's warnings. `lolly adobe idml document.indd` lists every spread with the Lolly Design inputs it maps to, with no profile or download needed. The same command reads an exported `.idml`.
:::

### What an IDML import carries

Each spread becomes a Lolly Design page set. The import report lists what was approximated or dropped. Bundled images go into the library. If a linked photo is missing, select its filename in Navigator, then choose **Set image** in Inspector and upload the original. The frame keeps its size and position. The import does not claim to match InDesign: compare the result with your original before sharing.

| From InDesign | In Lolly Design |
|---|---|
| Paragraph and character styles, including styles based on other styles | Font, size, weight, italic, underline, strike, colour, tracking and leading, resolved from the style chain with local overrides on top |
| Master page items | Placed on each page below the page's own items; an item you overrode on the page uses the page copy |
| Tables | Grouped frames, one per cell, with cell text, fills and borders; the table sits at the top of its text frame, below any text before it |
| Fill, stroke, corner radius, opacity and blend mode, from object styles and the item | The same properties on the box; a gradient uses its first colour |
| Bulleted and numbered lists | Lolly Design list lines |

::: details What IDML approximates or leaves out
**Approximated:** justified text is set left aligned, a frame that mixes sizes or fonts uses the most common ones, merged cells keep their combined size but not their inner borders, text threaded across frames appears in the first frame and corner shapes other than rounded are drawn rounded.

**Not carried:** space before and after paragraphs, indents, all caps, small caps, superscript and subscript, horizontal scale and skew, text wrap around objects, drop shadows and other effects, vertical alignment in a frame, table styles such as banded rows, and objects anchored inside text. The import report counts each one.
:::

<!--i:eti-building-->
## DXF drawings and floor plans

A `.dxf` file, ASCII or binary and saved by AutoCAD R12 through 2018, opens as a drawing. Each DXF layer becomes a group in Lolly Design. Inside a group, each colour is one or more path boxes (lines, polylines with arcs, circles, arcs, ellipses and splines) and each piece of text is a text box. Blocks are expanded to eight levels, array inserts are repeated and a dimension is drawn through the lines and text of its own block. The drawing is read on your device with a bundled WebAssembly module.

The drawing is scaled to fit about 2,400 pixels on its long side. The import report gives the real scale as "one pixel is N mm", read from the file's `$INSUNITS` setting. A file that states no units is read as millimetres, and the report says so.

Nothing is guessed. A text box carries the font the file names: a TrueType style's typeface, a font file name such as `arial.ttf`, or an inline MTEXT font. A style that uses an SHX font, which Lolly cannot draw, keeps its wording in the default font and is listed in the report. External references (XREFs), paper-space layouts and viewports, layers the file turns off or freezes, and every entity that is not drawn (hatches, solids, leaders, images and the rest) are counted in the report and left out. Open an external reference as its own file to import that drawing.

A DXF file written by Lolly's own DXF export reads back at its real size.

::: details DXF limits and the command line
The file can be up to 32 MB, with up to 2 million group codes, 250,000 entities and 10,000 blocks. One import makes at most 2,000 Lolly Design layers and splits a large layer into several path boxes. For a very dense drawing, the report lists what did not fit. In the command line, `lolly dxf plan.dxf` prints the report, `--output=plan.svg` writes an SVG preview, `--output=plan.json` writes the Lolly Design boxes and `--layers=WALLS,DOORS` keeps only those layers.
:::

<!--i:eti-pen-tool-->
## Affinity files

A native Affinity file is read on your device with a bundled WebAssembly module. Affinity is not needed. Files from Affinity 1, 2 and 3 open: `.af` is the Affinity 3 document, and `.afdesign`, `.afphoto` and `.afpub` come from earlier versions. An `.aftemplate` template opens the same way.

What comes in as editable layers:

- Each artboard becomes a frame. A file with no artboards becomes one frame per page or spread.
- Groups keep their names as Lolly Design groups. Layer opacity, visibility and the common blend modes carry over.
- Rectangles stay rectangles. Other shapes, curves and compound shapes become path layers with editable nodes.
- Solid fills, linear and radial gradients, and strokes with their width, caps, joins and dashes. A drop shadow becomes Lolly Design's shadow.
- Text stays text, with its font family, weight, size, colour, alignment, underline, strikethrough, italic and runs of different styles. Tables become a text layer per cell with a line on every edge.
- Placed pictures and pixel layers become picture layers.

The import report lists everything else, one line per kind with a count: effects (bevel, blur, glows, inner shadows and overlays), adjustments and live filters, masks, master pages and anything approximated, such as gradient midpoints, strokes drawn inside or outside a curve and CMYK pictures shown without their colour profile. Lolly Design lays out text again, so line breaks and spacing can differ from Affinity. Fonts that are not installed are replaced by the closest available face. The closest available face replaces a font that is not installed.

If the layers cannot be read, Lolly Design opens Affinity's embedded preview as one picture with no editable layers and shows a note. In Unpack, an Affinity file shows its page pictures, text, colours and font names.

::: details Affinity limits and the command line
The file can be up to 96 MB, decoded pixel layers up to 32 million pixels and the returned pictures up to 128 MB. A file over a limit, a library of assets, brushes or styles, and a file cut short each stop with a plain message. The reader works in a background worker, so a large file does not freeze the page.

In the command line, `lolly affinity file.afdesign` prints the kind, size, artboard and page counts and the container version. `--preview=preview.png` writes the embedded preview and `--output=design.json` writes the Lolly Design layers and the report.
:::

::: note Affinity has no published file format
The reader was written from a public description and checked against public documents, with no Affinity software. The reader is AI-assisted. A file from a build or platform outside the tested set can fail or fall back to its preview. When the result matters, export SVG or PDF from Affinity and import that instead.
:::

The reader's [source and provenance](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity) are published beside the module.

<!--i:eti-code-->
## Bannerbear templates

Bannerbear's V5 API returns a template's full layer design, so a template opens as an editable document with no Bannerbear session. Download the template's JSON, or let [`lw render-api inventory`](/info/work-move-from-render-api.html) keep a copy of each template. Then open the file here or run `lolly import template.json` in a terminal.

- **What comes in.** Text, rectangles, circles and rectangle and circle image containers keep their position, size, rotation, opacity and the styling Design can hold. Layer names become stable ids, so old requests can reach the same layers by name.
- **What is approximated.** An SVG shape becomes a plain box at the same place, for you to replace with the artwork.
- **What stays out, and is listed.** Pictures are named with their addresses and are not fetched. Fonts are named and not copied. QR codes, bar codes, ratings, Lottie, audio waves, animated backgrounds and groups are left out, because their properties could not be confirmed from public documentation. So are hidden layers, and anchored or responsive layers with no fixed box.

Bannerbear V2 and Placid return only field names and a preview, so those templates are rebuilt against a reference.

::: note Not yet run against a live Bannerbear account
This import was built from Bannerbear's public documentation. Compare the result with the template's preview.
:::

<!--i:eti-layers-->
## What happens to the layers

The importer maps layers onto Lolly Design's boxes and keeps as much as possible editable:

- **Text stays text.** Type becomes text boxes with content, size, alignment, weight, line height and per-run colours.
- **Shapes stay shapes.** Rectangles, rounded rectangles, ellipses and pills become native shape boxes with their fills, opacity, rotation and corner radii.
- **Images are extracted.** Bitmaps go into **My images**, your on-device library, and are placed as image boxes.
- **Complex vector art is kept as a picture.** Paths, gradients, complex blend stacks, unusual strokes and other paint the box model cannot express become SVG image boxes that keep the look.
- **Geometry follows the source.** SVG positions, sizes and rotations use browser geometry. PDF imports read page coordinates and character advances.

A PDF import keeps clipping and supported effects inside transparent SVG artwork. Text fragments that belong together are joined; separate styles and distant columns stay apart. Cropped text, missing fonts, approximate CMYK colours and unsupported effects need review: compare the import with the original before you share the result.

<!--i:eti-palette-->
## Fonts and colours on your design system

- **Type moves to your design system's faces.** An imported font that is not available maps to a face of the active design system. Monospace families map to the mono face, and weights clamp to the cuts that exist. A notice lists each change and offers **Add brand fonts**; Back returns you to the imported design. To keep your company's typeface, add the typeface in the **Type** room of [Lolly Design System Setup](/info/brand-studio.html) before importing.
- **Colours are checked.** Every imported fill passes the same colour check native boxes use. Snap colours to the active colourway's swatches with the normal pickers.

**Share with rules** keeps source font names and offers a repair instead of substituting faces. See [Share a design with rules](/info/create-a-tool.html).

<!--i:eti-grid-->
## Penpot layouts: kept or fixed

A native `.penpot` file keeps its supported flex and grid layouts, nested groups, named pages, group opacity and blend modes. The design stays responsive in Lolly Design; [Layout in Lolly Design](/info/design-layout.html) explains the controls. Groups with masks, shadows or blur become an SVG asset when their look can be preserved. An unsupported combination reports an error.

Penpot's legacy ZIP export stores each page as SVG. Those pages import with each layer at its fixed position and no layout rules. The message after the import says how many layouts became fixed positions. A board exported from Penpot as SVG does not list its layouts, so it imports the same way with no message. Use the native `.penpot` export to keep layouts editable.

<!--i:eti-image-->
## Photoshop files

Photoshop imports accept 8-, 16- and 32-bit RGB, grayscale, CMYK and Lab documents. Previews use 8-bit pixels: Lab converts to sRGB and HDR clips to the display range. Unsupported text, effects and smart objects become approximations or picture layers.

To inspect a document, or to keep an untouched copy of its source bytes, use the CLI. Visual parity with Photoshop is not verified.

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

`lolly import` turns a Photoshop template into a Lolly Design JSON document with live text boxes, shapes, paths, fills and placeholder-keyed picture boxes (`photo:<sha12>`), writing each picture layer PNG into `--media` so `lolly package design.json --asset-dir=media` can pack a `.lolly` file.

Lolly Darkroom also opens Photoshop and GIMP layers for grading; see [Lolly Darkroom](/info/darkroom.html).

<!--i:eti-film-->
## Make it a video

Choose **As timed scenes**, or drop the file anywhere on the gallery and pick **Make a video from its frames**. A Figma file's top-level frames, a Penpot file's boards or a PDF's pages each arrive as a timed clip, in order.

Lolly Design's renderer draws each frame as a vector still, with text as outlines and images embedded. Scenes stay sharp at any export size and need no fonts at playback. The result is an ordinary [Sequence](/info/sequence-editor.html) session: reorder and trim clips, add a music bed, record a voiceover, put text on top and export **MP4, WebM, GIF or APNG**.

<!--i:eti-sparkles-->
## Keep going

An imported layout is an ordinary Lolly Design session:

- <!--i:link--> **Make it a reusable tool.** Use [Share a design with rules](/info/create-a-tool.html) to choose the text, images and approved choices recipients may change, then share one portable `.lolly` tool. Layer locks help while you edit; they are not recipient permissions. For custom inputs and behaviour, see [Authoring tools](/info/authoring-tools.html).
- <!--i:layers--> **Mix in tools.** Any box can hold another Lolly tool, such as a QR code or a chart, as a live asset that re-renders on load.
- <!--i:layers--> **Animate the layers.** Import onto **Replace the board**, select layers and choose **Choreograph**; see [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc).
- <!--i:download--> **Export the design.** SVG, PDF, Print PDF, Print TIFF, PNG, JPG and WebP work as for any Lolly Design document, as does **InDesign IDML** for a round trip ([Export a file](/info/exporting.html#word-opendocument-and-indesign)).
- <!--i:folder--> **Make many.** Drive it from [Lolly Batch](/info/batch.html#make-many-versions-of-one-design), one finished file per spreadsheet row, or keep it in a [Lolly Projects](/info/find-your-work.html#find-something-you-saved) folder.
- <!--i:palette--> **Bring the tokens across.** Lolly's colours are [DTCG design tokens](/info/design-tokens.html), the format Penpot reads and writes and Tokens Studio brings to Figma. The palette you design with and the palette Lolly applies can be one file. Import the tokens in [Lolly Design System Setup](/info/brand-studio.html).

<!--i:eti-shield-check-->
## Limits and safety

- Imported SVG is treated as untrusted: scripts, event handlers and foreign objects are removed before parsing, and anything kept as an image is cleaned again when it is stored. Nothing runs and nothing leaves the device.
- SVG artwork, including a Penpot export read as SVG pages, is capped at **2,000 elements**; anything past that is dropped with a warning.
- A Lolly Design document holds up to 20,000 layers and 256 pages, and a file over 100 MB is refused.

[Formats](/info/formats.html) lists every other file Lolly opens, from photos to audio. For newly written text, see [Text in Lolly Design](/info/text-composition.html).
