# Import a design

Open a file from Figma, Penpot, Illustrator, InDesign, Photoshop or Affinity in Lolly Design, and edit its text, shapes and pictures. The file is read on your device and nothing is uploaded.

::: steps
- <!--i:eti-lolly--> **Open the importer** In [Lolly Design](/#/tool/design), open the **Lolly menu** and choose **Import a design**.
- <!--i:eti-layers--> **Choose how** Under **Import as**, replace the board, add artboards or make a video.
- <!--i:eti-upload--> **Pick the file** Each layer becomes a box you can edit.
- <!--i:eti-eye--> **Compare** Check the fonts and colours against the original.
:::

![Lolly Design with a poster on the canvas and the Lolly menu at the top of the tool rail](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Choose how the file comes in

| Import as | What you get |
|---|---|
| **Replace the board** | One page, at the size of the file. A long PDF or deck asks which page. |
| **As artboards** | Every page or slide as an artboard |
| **As timed scenes** | Every page as a scene on the timeline |

<!--i:eti-image-upload-->
## What comes in from each app

| App | File | What comes in |
|---|---|---|
| **Figma** | `.fig`, from *File → Save local copy* | Editable layers, with no Figma account or plugin |
| **Penpot** | `.penpot` or `.zip` | Boards, layers, pages and groups. A `.penpot` file also keeps its [layouts](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` saved as *PDF-compatible*, or `.pdf` | Vector art, text and pictures |
| **InDesign** | `.idml`, or `.indd` and `.indt` as a [preview](#indesign-files) | Every spread with its margins |
| **Photoshop** | `.psd` or `.psb` | Text, shapes and paths. [Other layers](#photoshop-files) become pictures. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` or `.aftemplate` | [Artboards, shapes, text and pictures](#affinity-files) |
| **PowerPoint** | `.pptx` | One slide or all of them. [Rebrand a deck](/info/rebrand.html) changes the look too. |
| **AutoCAD and CAD apps** | `.dxf` | [Lines, curves and text](#dxf-drawings-and-floor-plans), in groups |
| **Any other design app** | `.svg` | Shapes, text and pictures. In Figma, untick *Outline text* before you export. |

::: details Premiere, Final Cut and Bannerbear files
- **Premiere** and Final Cut Pro 7: an `.xml` file, or a Lolly XML and media ZIP. [Premiere XML exchange](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO and Final Cut Pro X**: an `.edl`, `.otio` or `.fcpxml` file (1.8 to 1.11). [EDL, OpenTimelineIO and FCPXML exchange](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: a V5 image template as `.json`. [Bannerbear templates](#bannerbear-templates)

For the timeline files choose **Replace the board**. The clips open on the timeline and the import report lists what was not applied. [Formats](/info/formats.html#bringing-files-in) has every other file Lolly opens.
:::

No file to hand? Open one of these designs.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## What happens to the layers

- **Text** stays text, with its size, weight, alignment and colours.
- **Rectangles, circles and pills** stay shapes, with their fill, opacity and rotation.
- **Pictures** go into **My images** on your device.
- **Complex art** with gradients or blends becomes a picture that keeps its look.

Compare the result with the original before you share. Cropped text, missing fonts and CMYK colours can look different.

<!--i:eti-palette-->
## Fonts and colours on your design system

A font you do not have changes to one from your design system. A notice lists each change and has an **Add brand fonts** button. To keep your company's font, add the font in the **Type** room of [Lolly Design System Setup](/info/brand-studio.html) before you import. Imported colours stay as they are until you pick others from your palette.

<!--i:eti-info-->
## Notes for each app

::: details Penpot layouts: kept or fixed
A `.penpot` file keeps its flex and grid layouts, nested groups, named pages, opacity and blend modes. [Layout in Lolly Design](/info/design-layout.html) explains the controls. A group with a mask, a shadow or a blur becomes a picture where the look can be kept, and an unsupported combination shows an error.

Penpot's older ZIP export has each page as an SVG, so every layer has a fixed position. The message after the import gives the number of layouts that became fixed. A single board exported as SVG imports the same way, with no message.
:::

::: details InDesign files
**The `.indd` and `.indt` import is a preview.** Spacing, styles and effects can differ from InDesign, and the import report lists the warnings. When the result matters, export an `.idml` file from InDesign (*File → Export → InDesign Markup*) and import that file.

Lolly converts the file on your device, without InDesign. Files from InDesign 2.0 and later open, up to 100 MB in the app and 128 MB in a terminal. You can cancel the conversion.

- **Kept:** paragraph and character styles, master page items, tables, lists, fills, strokes, rounded corners, opacity and blend modes.
- **Approximated:** justified text is left aligned. A frame with several sizes or fonts uses the most common ones. A gradient uses its first colour. Text that runs through several frames is all in the first one. Merged cells lose their inner borders, and corner shapes other than rounded are drawn rounded.
- **Left out:** space before and after paragraphs, indents, all caps, small caps, superscript, subscript, horizontal scale, skew, text wrap, shadows, other effects, vertical alignment in a frame, table styles and objects anchored in text. The report counts each one.
- **Missing photo:** select its name in the Navigator, choose **Set image** in the Inspector and upload the original.

In a terminal, `lolly adobe indd document.indd --output=document.idml` converts a file and `lolly adobe idml document.indd` lists every spread. The converter was written from sample files. [Source and caveats](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop files
Lolly opens 8-, 16- and 32-bit RGB, grayscale, CMYK and Lab documents, and shows them in 8 bits. Text, effects and smart objects that Lolly cannot read become pictures or approximations. A match with Photoshop is not verified, so compare the result.

In a terminal, inspect a file, keep an untouched copy, or make a Lolly Design document:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

The last command writes each picture layer as a PNG in `media`, so `lolly package design.json --asset-dir=media` can make a `.lolly` file. [Lolly Darkroom](/info/darkroom.html) also opens Photoshop and GIMP layers for grading.
:::

::: details Affinity files
Files from Affinity 1, 2 and 3 open on your device, without Affinity.

- **Kept:** artboards (or pages), groups and their names, opacity, common blend modes, rectangles, curves with editable points, solid and gradient fills, strokes, drop shadows, text styles, tables and pictures.
- **Left out or approximated:** bevel, blur, glow and other effects, adjustments, live filters, masks, master pages, strokes inside or outside a curve and the colour profile of CMYK pictures. The import report lists each one with a count.
- **Text** is laid out again, so line breaks can move. A missing font changes to the closest one.

Affinity does not publish its file format. The reader was written with AI assistance from a public description and was not checked in Affinity. If the layers cannot be read, the file opens as one picture with a note. When the result matters, export an SVG or a PDF from Affinity.

A file can be up to 96 MB, with 32 million decoded pixels. Asset libraries, brushes and styles do not open. In a terminal, `lolly affinity file.afdesign` prints the details, `--preview=preview.png` writes the preview and `--output=design.json` writes the layers. [Source and provenance](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF drawings and floor plans
ASCII and binary files saved by AutoCAD R12 to 2018 open. Each DXF layer becomes a group, and each piece of text becomes a text box. The drawing is scaled to about 2,400 pixels on its long side. The import report gives the real scale as "one pixel is N mm". A file with no units is read as millimetres.

- **Left out, and counted in the report:** external references (XREFs), paper-space layouts, viewports, layers that are off or frozen, hatches, solids, leaders and images. Open an external reference as its own file.
- **Fonts:** Lolly cannot draw SHX fonts, so that text uses the default font.
- **Limits:** 32 MB, 2 million group codes, 250,000 entities, 10,000 blocks and 2,000 Lolly Design layers. Blocks expand to eight levels.

In a terminal, `lolly dxf plan.dxf` prints the report. `--output=plan.svg` writes a preview, `--output=plan.json` writes the boxes and `--layers=WALLS,DOORS` keeps only those layers.
:::

::: details Bannerbear templates
Download the V5 template's JSON, or let [`lw render-api inventory`](/info/work-move-from-render-api.html) keep a copy of each one. Open the file here, or run `lolly import template.json`.

- **Kept:** text, rectangles, circles and picture frames, with position, size, rotation and opacity. Layer names become ids, so old requests can use the same names.
- **Approximated:** an SVG shape becomes a plain box, ready for the artwork.
- **Listed and left out:** pictures and fonts are listed and not downloaded. QR codes, bar codes, ratings, Lottie, audio waves, animated backgrounds, groups, hidden layers and layers with no fixed box are left out.

This import was built from Bannerbear's public documentation and has not run against a live account. Compare the result with the template's preview. Bannerbear V2 and Placid give only field names and a preview, so rebuild those templates by eye.
:::

<!--i:eti-film-->
## Make it a video

Choose **As timed scenes**, or drop the file on the gallery and pick **Make a video from its frames**. Each frame, board or page becomes a clip in order. Trim the clips, add music or a voiceover, then export MP4, WebM, GIF or APNG. [The sequence editor](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Keep going

- [Share a design with rules](/info/create-a-tool.html): let other people change the words and pictures.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animate the layers of an imported page.
- [Make many versions](/info/batch.html#make-many-versions-of-one-design): one finished file for each row of a spreadsheet.
- [Export a file](/info/exporting.html#word-opendocument-and-indesign): print, web and InDesign IDML.
- [Design tokens](/info/design-tokens.html): bring your colours from Penpot or Tokens Studio.

<!--i:eti-shield-check-->
## Limits and safety

- A file can be up to 100 MB, and a Lolly Design document up to 20,000 layers and 256 pages.
- SVG artwork stops at 2,000 elements. Lolly shows a warning and leaves out the rest.
- Lolly removes scripts, event handlers and foreign objects from every SVG, so no code in the file runs.
