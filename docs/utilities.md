# Utilities

The **Utilities** tab (`#/u`) has jobs for files you already have: a photo in the wrong format, a PDF that carries too much or two spreadsheet versions to compare. Utilities run on your device, and the file you bring is not uploaded.

![The Utilities tab: a featured strip with Lolly Verify and Jump, then cards for Lolly Compare, Lolly Convert, Prepare for sharing, Lolly Verify, Unpack, Read and extract, Lolly Rebrand, Lolly Colour Lab and Spreadsheet](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%2C.brand-tips%7Bdisplay%3Anone!important%7D&tolerance=0.03&waitSelector=.utilities-view%5Bdata-shots-settled%5D&format=svg&walker=1&dark=1&filename=aud-utilities)

<!--i:eti-search-->
## Find the right utility

- <!--i:document--> **Write a text or Markdown file:** [Lolly Write](/t/write). Start with **New file** in Projects or its background menu, or open Lolly Write from Utilities. **Save to Projects** keeps an editable document; **Save to Assets** and **Download** make text files. Lolly Text also offers **Save to Projects** beside its asset save.
- <!--i:shieldcheck--> **Share a file safely:** [Prepare for sharing, Lolly Verify and Redact](#share-a-file-safely).
- <!--i:search--> **See what changed between two versions:** [Lolly Compare](#see-what-changed).
- <!--i:convert--> **Change a format or a size:** [Lolly Convert and Compress](#change-a-format-or-a-size).
- <!--i:document--> **Get the words or pictures out:** [Unpack, Text or Read and extract](#get-the-contents-out).
- <!--i:seal--> **Check where a file came from:** [Lolly Verify](#check-where-a-file-came-from).
- <!--i:layers--> **Rearrange or sign PDF pages:** [Pages and Sign](#pdf-pages).
- <!--i:neurobeat--> **Cut or clean audio and video, or record your voice:** [Trim, Clean, a voice note in Lolly Audiogram and Lolly Script audio](#audio-and-video).
- <!--i:palette--> **Check a colour or build a palette:** [Lolly Colour Lab, Contrast and Lolly Palette Lab](#colour).
- <!--i:checklist--> **Read or fix a spreadsheet:** [Spreadsheet](#spreadsheets).
- <!--i:pentool--> **Move a deck onto your design system:** [Lolly Rebrand](#decks).
- <!--i:star--> **Everything else:** screenshots, QR scanning, a countdown, a one-link page and more, under [More utilities](#more-utilities).

<!--i:eti-box-->
## Built into the app, or a tool

Most utilities are tools. A tool keeps its inputs in the URL, so it saves sessions, reopens from a link, renders from the CLI and exports through the shared pipeline.

The rest are **views**: pages of the app with no manifest and no export panel. Lolly Compare, Lolly Convert, Prepare for sharing, Lolly Verify, Unpack, Read and extract, Lolly Rebrand, Lolly Colour Lab, Spreadsheet and Lolly Script audio each have a card.

A view keeps no session. A view can use the app's own controls, run as a tall page and hold a 200,000-row grid or a 400-page document. A view does not keep the file you drop; you take away a download or a copy. Lolly Convert keeps finished copies in **Recent file operations**, Prepare for sharing can **Add to library** and Lolly Rebrand keeps each deck as a project.

Every tile can be starred ([Your favourites](/info/favourites.html)) and has a details dialog. A view's tile has no *keep offline* or *saved sessions*, because views ship inside the app.

<!--i:eti-shield-check-->
## Share a file safely

### Prepare for sharing

Prepare for sharing (`#/prepare`) looks through text, JSON, YAML, HAR and ZIP files on your device and suggests what to replace before you share them. You choose the replacements, review each original beside its copy, then copy, download, send or save the result to the library.

Suggestions cover credential fields and common token shapes, email, payment-card, bank-account, phone, date, postcode, address and possible name patterns.

::: warning Suggestions can be wrong or miss things
Review each copy beside its original before you share the copy.
:::

**Keep all** and **Continue unchanged** stay available. Add a missed exact value or a sensitive field name, edit a replacement or choose individual occurrences. Identical values share one replacement across every file in the job.

Text opens the same panel for the selected input text, or all of it when nothing is selected. Files in Assets and saved file results have a **Prepare for sharing** action, and exported file utilities offer it for the copy.

::: details Hidden data, Redact and DOCX properties
For a PDF, JPEG, PNG or SVG file, tick **Also remove hidden metadata from the copy** inside the panel. The copy's metadata is inspected again afterwards. Removal can invalidate signatures, remove colour profiles or discard JPEG HDR gain maps.

Visible content needs its own review. **Lolly Redact** opens the selected original in its own utility, and its exported copy can come back to preparation. Opening a utility leaves the preparation view, so finish or download other copies first.

Supported DOCX files can remove these from a new copy: selected core and custom properties, document statistics, Company, Manager, Template, hyperlink base and the application name and version. Other application properties and Office content stay inspect-only. Property-dependent fields, bound controls and digital-signature data prevent cleanup. A field or relative link that uses one of the newer properties keeps that property, and files with charts, pictures, shapes or embedded objects keep the application name and version. Audio, OCR and language-model expansion are separate work.
:::

::: details Limits, and what is kept
Jobs accept up to 100 files, 32 MiB each and 64 MiB in total. Text inspection stops at 1 MiB per file or value. ZIP inspection has a global 300-member limit, three archive levels and a 64 MiB expansion budget. Unsupported, encrypted or malformed members are listed as uninspected and can be kept or removed. Names and archive comments are not inspected, and rebuilding removes archive comments and empty directory records. YAML aliases are inspected at their anchors, without expanding sensitive field context where an alias is used. Reports state these limits: zero suggestions does not certify that a copy holds no private data.

Working originals, replacement maps and preview content stay in memory, and clearing or leaving the view releases them. Saving a recipe keeps category choices and custom field names, without earlier text, literal rules or mappings. **Add to library** saves the result bytes into normal library backup and sync; it does not save the source or the map. Downloaded reports contain counts, scope IDs, hashes and limits, without filenames or private values.
:::

::: details In the terminal
The CLI uses the same engine and needs no catalog:

```sh
lolly prepare request.har
lolly prepare request.har --review-file=private-review.json
lolly prepare request.har --choices=private-review.json --output=prepared.har
lolly prepare one.json two.yaml --replace-all --out-dir=prepared
lolly prepare image.png --strip-hidden-data --output=prepared.png
```

The default JSON report never fails only because findings remain. `--review-file` output contains private values and editable choices bound to source hashes, so keep that file private. `--recipe`, `--save-recipe`, `--rules` and `--report` support repeated work. Files are created with owner-only permissions, and existing files are preserved. Partial delivery reports successful copies separately from failures.

In the TUI, press **P** from Tools, add file paths, inspect, choose replacements, review coverage with Tab and download the copies. Escape cancels.
:::

<a id="strip-hidden-data-and-redact"></a>
### Hidden data and Redact

**[Lolly Verify](/#/verify)** lists the metadata inside a file you drop: locations, devices, authors, edit history, tags and Content Credentials. **Cleaned copy** saves the file without that metadata, for JPEG, PNG, SVG and PDF files and for M4A, WAV, MP3, FLAC and Opus audio. A cleaned copy carries no credit, so when the file recorded its sources Lolly Verify offers the credit as text and the clean file with a separate `CREDITS.txt`. For a PDF, **Accessibility checks** lists each of Lolly's checks as passed, failed, not applicable or needing a person. The list is not a verdict. To remove chosen properties from a DOCX file, use [Prepare for sharing](#prepare-for-sharing), which also shows other Office hidden content for inspection.

**[Lolly Redact](/t/redact)** blacks out sensitive content by rebuilding the file, then checks the output before the download. Redact is a tool and saves sessions. When a PDF you load is already digitally signed, Redact shows one line above its download button: the signature will not verify on the saved copy. Lolly Verify lists the signature with the same warning. The download still works, and the original file is not changed.

Lolly Strip Hidden Data used to be a tool of its own. [Its address](/t/strip-data) now opens Lolly Verify. An older link that carries its settings, the CLI and the MCP server still run the tool.

::: details What a cleaned copy removes from audio
M4A, WAV, MP3, FLAC and Opus files keep their audio byte for byte. The sound is copied, never re-encoded, and the clean copy is read again before the download starts.

- **M4A:** the title, comment, description, encoder, artist and other tags, Content Credentials, XMP, the handler names and the creation times. The offsets that point at the audio move to match.
- **WAV:** the INFO tags and the broadcast (bext), iXML, XMP, ID3 and Content Credentials chunks.
- **MP3:** ID3 tags at either end, with any Content Credentials inside them, and APE and Lyrics3 tags. The first frame keeps its encoder header, because players read the track length from that frame.
- **FLAC:** tags, pictures, cue sheets and Content Credentials. The stream information and the seek table stay.
- **Opus:** the tags and the encoder name.

Not supported yet: RF64 WAV files, Ogg Vorbis, Opus files whose tags span several pages, and fragmented MP4 files with tags between their fragments. Lolly refuses these files and never hands back a copy it has not cleaned.
:::

#### Two ways to redact a PDF

By default, Redact flattens each PDF page to a picture and burns the bars into the picture. Nothing readable is left. The text can no longer be selected or searched, and the file is usually larger. Use this mode when you are unsure.

Turn on **Keep text** to remove only what sits under each bar and keep the rest of the page as real text and drawings. Lolly cuts the glyphs, picture pixels, drawing paths, comments, links and form fields under a bar from the file, and removes the document's metadata and attachments. After the rewrite Lolly reads the new file again and looks under every bar for text, picture pixels, drawings and annotations. If anything is left, or something cannot be checked, nothing is saved and you are told to turn Keep text off. A shape only partly under a bar is clipped, not cut, so its outline data stays in the file. Bars are plain rectangles in this mode. Pages with pictures inside their content, or with text next to a bar in a font Lolly cannot measure, are refused.

![Lolly Strip Hidden Data: the file arrives on the canvas and the badge states plainly that nothing is uploaded](/t/url-shot?url=%2F%23%2Ftool%2Fstrip-data&width=1200&height=750&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&filename=aud-strip-data)

<!--i:eti-eye-->
## See what changed

**Lolly Compare** (`#/compare`) puts two versions side by side on your device. It compares text, JSON, YAML, tables (CSV, TSV or XLSX) and image or PDF-page previews. For DOCX, PPTX and PDF files it compares the extracted text. Lolly Compare does not change the sources, merge, apply edits, save the inputs or send their contents anywhere.

The same comparison opens from Assets and from file-operation review, including a saved copy with a reselected original whose hash must match. **Compare table files** in Spreadsheet and **Compare document text** in Lolly Unpack also open the comparison. Changed values start folded, and a downloaded report holds only the summary until you select **Include source names, paths and values**. The inputs never enter the address bar or a default report.

::: details YAML structure
**YAML structure** compares one YAML 1.2 data document. Mapping keys match by name in any order; arrays keep the selected position or stable ID rule. Strings, booleans, null and finite numbers are supported. Integers must fit JavaScript's safe integer range, and mapping keys must be unique strings. Quoted values, dates and words such as `yes` and `on` stay strings. Comments, quoting and formatting are not compared: choose **Text** to review those on the same captured sources.

Tags, directives, anchors, aliases, merge keys, multiple or empty documents and unsupported values are refused with an explanation. Refused or over-budget content cannot establish equality. Each side is limited to 2 MiB of UTF-8 text, 64 nesting levels, 20,000 data and key nodes and 64 KiB per scalar, and further token and parser limits bound the work before values are built. Assets and file-operation review offer the same YAML and Text choices, and changing modes does not fetch a newer asset or change the original files.
:::

::: details Tables
The first row supplies column labels. Worksheets match by unique name, and columns by unique label. **Row key** chooses a common column, whose unique non-blank values detect moved, inserted and removed rows. Missing, duplicate or blank keys fall back visibly to row position and keep every ambiguous row. CSV and TSV keep quoted multiline cells and blank records. XLSX uses cached values, without evaluating formulas or comparing formatting. Each side is limited to 16 sheets, 10,000 rows, 256 columns and 100,000 cells, and CSV or TSV text to 2 MiB.
:::

::: details Documents
**Document alignment** uses reading position, exact text anchors or the slide IDs kept by related PowerPoint revisions. Exact text anchors detect unique moved units and pair edited gaps by position, with a visible fallback for repeated text. DOCX units are body blocks and footnotes, never invented pages or stable IDs. PPTX units include slide text, tables and speaker notes. PDF units hold each page's extracted text, and geometry may decide the reading order. Scans have no text without OCR, which Lolly Compare does not run.

Two PDFs from Assets or file-operation review keep the visual comparison by default and offer **Extracted document text** as an alternative. DOCX file-operation review compares supported document properties by default, so metadata cleanup stays visible; its **DOCX comparison** control also offers **Extracted document text**, including for documents whose properties are inspect-only. Text review does not compare document properties.

Office and PDF files are limited to 32 MiB per side. Office archives must fit 8 MiB per part, 64 MiB expanded and 4,096 archive entries. Document text is limited to 2,000 blocks, 200 slides, 64 PDF pages and 2 MiB per side. Skipped or unread content is reported as partial, and matching kept text cannot establish full equality. Appearance, formulas, drawings, charts and asset dependencies are outside content comparison.
:::

<!--i:eti-refresh-->
## Change a format or a size

### Convert

Drop or choose a file, or a batch of up to 20 images, pick an output format and make a copy. Every conversion runs in the app, with no upload and no service. Finished copies stay in **Recent file operations**, even after a reload, to download or share. Your originals are not kept.

![The Convert view before a file arrives: a drop area for a file or a batch of images with the Choose files button and the limits line (images, fonts, video, documents and data, up to 20 files, 128 MB per file), and the empty Recent file operations list below](/t/url-shot?url=%2F%23%2Fconvert&width=1440&height=900&dpi=192&waitMs=2000&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&cropSelector=.convert-view&walker=1&format=svg&dark=1&filename=util-convert)

| You bring | You can get |
|---|---|
| TrueType, OpenType or WOFF | WOFF or the font's own outline format, whole or cut down to the glyphs you choose |
| SVG or SVGZ | its compressed or uncompressed twin, a copy with its viewBox fitted to the artwork, plus the image formats below |
| Any image the app can decode | JPEG XL (lossy or lossless), PNG, JPEG, WebP, AVIF, TIFF, BMP, PDF (one page, sized to the pixels) or ICO. A JPEG can also become a JPEG XL that keeps the original JPEG, and that file can give the JPEG back. |
| PDF | Markdown, a ZIP of one PDF per page, a ZIP of one PNG per page, a copy without its descriptive metadata or a copy with structural compression |
| PowerPoint `.pptx` or Word `.docx` | Markdown |
| Plain text `.txt` or Markdown `.md` | HTML, RTF, Word `.docx` or OpenDocument `.odt` |
| MP4, MOV, MKV or WebM video | the same tracks in another of those containers, or its audio track, both without re-encoding |
| `.xlsx`, `.csv`, `.tsv` or `.json` | any of the other three |

For images, **Quick presets**, **Quality**, **Longest edge (px)** and **Target file size (KB)** shape the copy. **Keep photo details** carries the author, copyright and capture date into a PNG, JPEG or WebP copy, and **Keep location** adds the GPS position, which is off until you turn it on. For a font, **Glyphs** keeps every glyph, Basic Latin, Western European or only the characters you type. The file chooser lists images, fonts, video, documents and data, up to 128 MB per file. A `.txt` or `.md` file is not in its list; drop the file onto the view instead. Batches of several files work for images only.

::: details What each conversion keeps
A font swap and an SVG to SVGZ swap are exact byte work, so an embedded Content Credential and outlined text come through untouched. Anything on the image row is decoded and re-encoded, with a bundled decoder for HEIC and HEIF photos where the browser has none. With **Keep photo details** on, the report lists what was carried and what was dropped. Camera details and a Content Credential are never carried. An animated image is refused, because a still copy would lose the animation. WOFF2 is recognised but has no conversion target, and the view says so.

**SVG fitted to its artwork** changes only the root `<svg>` tag: its viewBox moves to the painted artwork with room for strokes, and an absolute width and height keep their size per user unit. Paths, shapes and embedded images keep their bytes. A raster image inside an SVG stays a raster image, so this is never called vectorising. Text, `<use>` references, filters and markers are refused with the reason: their drawn edge cannot be measured exactly without a renderer. A viewBox that already fits is left alone. An embedded Content Credential no longer matches the changed file.

Vector-to-vector transcoding (SVG to EPS or DXF) is not offered: the engine's vector writers walk a rendered canvas, not arbitrary source SVG. Where a browser cannot encode the format you ask for, the view says so and never returns a PNG under an `.avif` name.
:::

::: details Spreadsheet and data choices
A spreadsheet, CSV, TSV or JSON file shows **How to read this file** beside the format.

- **Worksheets.** Pick one worksheet (the first by default) or **All worksheets**, which writes one file per sheet into a ZIP with a `manifest.json` listing each sheet's file, row and column counts and SHA-256, and any empty or chart sheet that was skipped.
- **Formulas** chooses between the results the workbook last saved (the default) and the formula text, starting with `=`. Nothing is recalculated. A shared formula is rewritten for each cell, and a cell that cannot be rewritten safely keeps its saved result. Number formats are not applied, so a date arrives as its stored serial number.
- **Delimiter and encoding.** For CSV and TSV you set the column delimiter (automatic detection also recognises semicolon-separated files) and the text encoding. Automatic reads UTF-8, or UTF-16 with a byte order mark, and reads anything else as Windows-1252. A chosen encoding refuses text that does not match.
- **First row** says whether the first row holds headings, is data (JSON then writes arrays of values) or sits under added `Column 1`, `Column 2` headings.

The report lists what the copy kept and what it left behind. A sheet too large to read in full is refused, not cut short.

`lolly files convert` takes the same choices as `--sheet`, `--all-sheets`, `--cells`, `--delimiter`, `--encoding` and `--header`. `--sheet` takes a worksheet's name or its position, counting from 0 for the first, and a name wins: `--sheet=2024` picks a sheet called 2024, and `--sheet=1` picks the second sheet unless one is called 1.
:::

::: details What Convert shows about a font, and subsetting
Convert shows what the font's own tables state: outline format, family and style, weight or weight range and named styles, glyph and character counts, the Unicode blocks covered and the `OS/2.fsType` embedding statement. A subset works on TrueType outlines only and is checked against its output bytes before the copy is saved. A font whose own flags mark it restricted, no subsetting or bitmap embedding only, or that states no permission at all, is not subset. Those flags are the font's own statement, not its licence, so a subset is never a rights grant.
:::

To make a PDF smaller, use the Compress operation of [Lolly Pages](#pdf-pages).

The **Lolly Convert Image** and **Lolly Convert Font** tools are now part of Lolly Convert: [Convert Image's address](/t/convert-image) and [Convert Font's address](/t/font-convert) open the view. An older link that carries settings still opens the tool, and both tools still run from the CLI.

<!--i:eti-package-->
## Get the contents out

### Unpack

**Unpack** (`#/unpack`) opens a design file and shows its words, vector marks, images, fonts, colours and attachments, each one viewable and downloadable. Nothing is uploaded, and the older `#/pdf` link still works.

Drop a PDF or Illustrator file, an SVG, an HTML page, an InDesign `.idml` or `.indd`, an Affinity file, a Penpot `.penpot`, a Figma `.fig`, a PowerPoint `.pptx` or a Photoshop or GIMP `.psd`, `.psb` or `.xcf`. What comes out depends on what the format holds:

| You bring | What comes out |
|---|---|
| PDF, Illustrator or PowerPoint | The words, because the file carries its glyphs. |
| SVG | Its `<text>` runs, in document order. Fonts are listed by name, without their files, since an SVG refers to its fonts rather than embedding them. |
| InDesign `.idml` or `.indd` | Fonts listed by name, without their files. Images are linked, not embedded, so their pixels are counted and never fetched. A native `.indd` is converted to IDML on your device first. |
| Affinity | Its page pictures, text, colours and font names. |
| Penpot | Embedded images, as real bytes. |
| Photoshop or GIMP | Every layer as its own named PNG, plus readable text from Photoshop type layers when present. |

A names-only font row cannot be downloaded, because the file holds no font bytes.

**The Text pass** rebuilds each page in reading order with the page's own vector picture next to the text. It notes how many columns it read and how many rotated runs it left out. Take the words away with **Copy all**, **Download .md** or **Download .txt**, or one page at a time. An SVG whose type was outlined to paths yields no text, as does a PDF whose text was converted to curves.

**Scanned pages have no text to extract.** A born-digital PDF contains its glyphs and their positions, so extraction works offline. A scanned page holds a picture of text. Lolly Unpack reports each such page as a scan, with a banner when every page is a scan. For scans, use the [on-device text reader](/info/ai-features.html): drop the image into [Lolly Verify](/#/verify) and press **Read the text in this image**, or open the image in Assets and press **Read text**.

**The tabs** sit in a strip pinned to the top of the report, and each appears only when a pass found something:

- **Palette:** named colour-table swatches (with HEX, CMYK, spot ink and page number) when a guidelines PDF, HTML or IDML file lists them, plus the distinct colours the file paints with, each with a copy button and a selection tick.
- **Logos:** vector marks, downloadable as SVG and sharp at any size. In a PDF, only a mark that looks like a logo goes here; a table, a paragraph set in outlines, a panel around text and any other drawing go under **Drawings**. A downloaded mark holds its own shapes and any text set inside its box, and leaves out the page's other text, the background and any photograph under the mark. An SVG with no nested `<symbol>` marks offers its root `<svg>` as one mark and notes a missing `viewBox`, artwork outside the box or a full-size background.
- **Images:** embedded rasters. Images that cannot be decoded or are linked from elsewhere are counted, not hidden. A linked image's pixels are never fetched.
- **Fonts:** one row per family, ordered by share of text with system faces last, each with its embedding caveats stated: a subset is called a subset, a names-only face carries no bytes and "no embedding restriction" is not called a licence.
- **Attachments.**

**Hidden words are reported first.** When covering shapes look like redaction bars (near-black or near-white flat rectangles), the alert leads the report with the hidden words shown. When coloured layout shapes cover text, the notice folds to one line that expands on click.

**Three hand-offs go straight into your design system:** a font row installs its face, a mark goes to the Logos room of [Lolly Design System Setup](/info/brand-studio.html) and the bar button (**Send N marks and M colours to Design System Setup**) sends your ticked marks, ticked colour-table swatches (with their own names, CMYK and spot values), mark fills from chosen marks only, font families and document title to the persistent tray. The send button is hidden when the active design system is read-only. None of these hand-offs re-reads the document; each uses what the passes already extracted.

Lolly Unpack reads up to 400 pages and 120 MB. Beyond that it reads what it can and says the rest is too long. In a PDF it looks for marks on the first 40 pages and takes 40 vector marks at a time, with **More marks** continuing through that window. From a terminal, `lolly unpack guidelines.pdf --out-dir=out --pages=4-6` reads any page range directly; MCP agents can call `lolly_unpack` for the same report and SVG marks. A single mark over 4 MB is not sent to Lolly Design System Setup: download the SVG instead. [From brand guidelines to a design system](/info/onboard-a-brand.html#marks) shows how to take marks, colours and typefaces out of a guidelines PDF.

### Read and extract

**Lolly Read and extract** (`#/extract`) gets the words, tables and pictures out of a PowerPoint deck (`.pptx`), a PDF or a Photoshop file (`.psd`), page by page and in reading order. Choose the **Pages** and set a **Character budget**; **Continue** reads on from where the budget stopped. **Recognised text** leaves out words read with low confidence.

A page that is a picture of its text offers **Read the text on this device**, which uses the on-device text reader. Each block read this way shows the model that read the words and how sure the model was. Take the result away with **Copy text**, or download it as **Text**, **Markdown** or **JSON**. Nothing is uploaded, and macros or scripts in the file never run. `lolly read --extract` gives the same result in the [CLI](/info/cli.html).

### Text

**[Lolly Text](/t/text-helper)** combines character browsing and text work in one tool. Its permanent tool ID is `text-helper`, so existing links keep working.

- **Characters & emoji** browses the loaded brand font or searches emoji. Picking a character copies its exact Unicode sequence.
- **Write & edit** opens a persistent editor with syntax highlighting, selection actions and Undo. Highlighting is a display aid, not a code validator. Unknown languages show as plain text. Snippet, Lolly Sandbox and code assets opened in Assets share the same highlighting. The editor and character grid use the active brand's font and interface colours.
- **Find an action** is a searchable chooser for editing, inspection, conversion and generation: the writing signals also shown in Lolly Verify and Assets, plain-language suggestions, de-identification with reviewable aliases, line and word comparison, regular-expression matching and replacement, JSON, YAML and TOML conversion, formatting and validation, encodings, checksums and ASCII lettering. Markdown can be previewed or downloaded as a document. QR codes stay in the QR tool.

Open a file or pick a text asset. **Open in Text** in Assets, Projects or a Lolly Verify text extract opens one too. **Save** adds the text to Assets, and to its source project when there is one. For text opened from one of your own assets the button reads **Save changes**, which updates that asset under the same ID so project references keep working; **Save a copy** in the same dialog keeps both versions. Save changes refuses to overwrite a source that changed after you opened the text. Text reads the complete file, up to 4 MiB, even where Assets shows a shortened preview. Drafts use normal saved-session storage and recovery, and edits do not put the document's contents into the address bar.

::: details Log analysis
Log analysis takes pasted or opened log text, including JSON lines and journal-style fields. It keeps unclassified lines and groups consecutive repeated events. Filter by text, severity, source and time; a row opens its original lines and fields. It does not read the system journal.

**AI synopsis** uses the optional local model to pick original excerpts, with source references. **AI rewrite** checks names, numbers and links before offering a result. Both need your review, and neither replaces the document automatically. The model downloads only when you ask. Actions show progress and **Cancel**. A result from an older edit cannot overwrite newer text.
:::

<!--i:eti-badge-check-->
## Check where a file came from

**Lolly Verify** (`#/verify`) has a card in the Utilities tab and pages of its own: [Verify It Yourself](/info/verify-yourself.html) and [Security & Verification](/info/security.html).

**Add your credentials** signs your own author name, contact, copyright notice, licence and title into an image, PDF, video or audio file as Content Credentials. Any credential already in the file is kept. Lolly Verify writes only the fields you fill in. A JPEG, PNG or WebP image also gets Lolly's Imprint, and the durable invisible watermark only when you tick its box. With several files open, **Sign all** signs each one with the same details and saves one zip. A file that could not be signed is listed by name and left out of the zip. Signing records your statement and that the bytes match. It does not show that the statement is true.

<!--i:eti-file-->
## PDF pages

**[Lolly Pages](/t/pages)** is the PDF page manager. Give it a 1-based expression such as `1-3,7,10-` to reorder, rotate, extract or delete those pages. It can also append a second PDF or split comma-separated ranges into separate files. The page strip shows the selection before download. Pages keeps the main document's own metadata and adds none of Lolly's. It refuses encrypted PDFs and XFA forms rather than risk a partial document. It refuses encrypted PDFs and XFA forms.

Pages also turns images into a PDF. Add photos, scans or screenshots, alone or with PDFs, and each image becomes one page in the same draggable sequence. **Image page size** sizes each page from the image's own resolution (**Match each image**, at 96 pixels per inch when the image gives none) or fits the image inside an **A4** or **US Letter** page, with **Image margin (mm)** setting the margin.

::: details How images become pages
A JPEG is placed without re-encoding and turned upright from its camera orientation; its location, camera details and any extra pictures stored in the file are left out. An 8-bit PNG keeps its exact pixels; a 16-bit PNG is reduced to 8 bits per channel, and a PNG's colour profile is not kept. An animated PNG is placed as its still picture, and other formats such as WebP or HEIC are converted to PNG first where the app can read them.
:::

::: warning A new PDF drops bookmarks, form fields and signatures
Rotating a single PDF edits that file, and a digital signature in it no longer verifies once the file is saved again. Every other operation builds a new PDF from copies of the pages, so bookmarks are not carried over, links to other pages stop working, form fields can no longer be filled in and the new PDF is unsigned. Before download, **What changes** lists what the operation does to the bookmarks, comments, links and form fields in your PDFs. When a PDF you loaded is already digitally signed, one line above the download button says its signature will not verify on the saved copy. The download still works, and the original file is not changed.
:::

::: details What changes in the PDF
Rotating a single PDF keeps everything but the signature working. When an operation builds a new PDF, comments and other annotations travel with their pages. A page you delete or leave out does not come along through a link or form field that pointed to it, and the signer's name, date and certificate are left out with the signature.
:::

Two more operations work on one PDF, the first in the list. Both were tools of their own, Compress and Sign, and a link to either still opens.

**[Compress](/t/pages?operation=compress)** shrinks a PDF by recompressing its images, at a **Light**, **Balanced** or **Strong** level, with an option to turn the images greyscale. The panel shows how much smaller the file is before you download. Text and vector graphics stay as they are, and a digital signature no longer verifies once the file is saved again. Compress and Sign show the same line above the download button for a signed PDF.

**[Sign](/t/pages?operation=sign)** places a transparent signature on a chosen PDF page, in PDF-point coordinates: drag it on the page or enter the numbers. Initials and today's date are optional. A Content Credential is on by default and records the profile signer only when **Use my details** is on. A password lock is available at download time, but not together with that credential, because encrypting afterwards would break the credential.

::: note Not a regulated e-signature
Sign makes a visible signed document with optional provenance, not a regulated e-signature or identity-verification service.
:::

From the command line the operation is an input: `lolly pages --operation=compress --level=strong --source=report.pdf --output=small.pdf`, or `--operation=sign` with `--signaturePage`, `--signatureInk` and the other sign inputs. `lolly compress-pdf` and `lolly sign` still run.

<!--i:eti-film-->
## Audio and video

**[Lolly Trim](/t/trim)** cuts audio and video at exact in and out points on your device. Under **Make** it also takes a **Poster frame** (the picture at the start point) or a **Contact sheet** of frames across the range. For a clip it can:

- keep or change the container, or make a GIF of up to 15 seconds;
- **Rotate** the picture, **Remove audio** or **Extract audio** as M4A, Opus or WAV;
- re-encode to a **Sharing size** of 1080p, 720p or 480p, or aim for a **Size limit (MB)**.

The result reports the real container and any codec the device could not handle.

::: warning Exact can keep frames from before your start
In an MP4 or MOV, **Exact** copies from the key frame before your start and marks the earlier frames for players to skip, but some editors and upload sites still show them. Choose **Re-encode** when nothing before the start may stay in the file.
:::

::: details Exact, Re-encode and Fast cuts
Lolly Trim copies packets when the chosen boundary and container allow. A copy can only begin on a key frame, so **Cut** offers three modes:

- **Exact**, the default, starts an MP4 or MOV copy at the key frame before your start, and re-encodes the picture of a WebM or MKV.
- **Re-encode** always re-encodes the picture, so nothing before the start is kept.
- **Fast** keeps the original packets and may start a little early.
:::

**[Lolly Clean](/t/clean)** reduces voice noise with the on-device speech model and trims silent edges to the exact sample.

- **Repair without a model.** This separate group handles steady background noise, 50 or 60 Hz mains hum, harsh s sounds, clicks, pops and room echo with plain signal processing. It needs no download, works offline and also runs in the terminal. The result lists each repair it made.
- **Loudness.** Lolly Clean normalises to podcast, streaming or broadcast loudness and keeps the output under a -1 dBTP ceiling. It reports loudness before and after, the loudness range and the true peak, measured to the EBU R128 standard.
- **Output.** Audio can leave as WAV, MP3, M4A or Opus. For a video, the picture is carried into the new container and the cleaned audio replaces its original track. Long recordings run in a background worker in the browser, so the page stays responsive.
- **In the terminal.** The terminal path accepts WAV, runs the model-free repair and leaves the speech model to the browser; other containers move to the browser tier or are refused by name.

**[Lolly Audiogram](/t/audiogram)** records a voice note. Lolly Voice Recorder is now part of Audiogram, and its old links still open.

- **Sound check.** Press **Warm the mic**. A level bar and short tips over the card tell you when you are too quiet, too loud, clipping or in a noisy room.
- **Record.** Press **Record**, speak for up to ten minutes, then press **Stop**. The recording becomes the card's **Audio** and the waveform is drawn from your voice.
- **Coaching.** Under **Recording** in the controls, **Target level** sets how loud a voice counts as right (soft and close, normal speech, or loud in a room) and **Coaching tips** turns the tips off while the level bar stays.
- **Save.** Export saves the sound alone as MP3, WAV, M4A or Opus, or the card as a video with the sound.

**Lolly Script audio** (`#/script`) is a writing surface over on-device speech. Write or paste a script. Markdown works: only the words are read, so code blocks and images drop out and links keep their text. Pick a voice, audition the voice, choose a speed and press **Generate speech** (or Ctrl or Cmd and Enter). Under the script are the word count and an estimate of the listening time. Under the script are the word count and an estimated listening time.

- **Shape the reading.** **Sound marks** type marks into the script, such as more energy, a question, a breath, a pause, a slower sentence or a word spelled out in phonemes. **Tips** explains each one. **Blend with** mixes a second voice into the first, with one slider for the weight.
- **Downloads and limits.** The first run downloads the voice model once, with its size shown before you start. After that the model runs on the device, and the script is never uploaded. A script past about five thousand characters gets a warning, not a refusal.
- **Save the clip.** **Save to your uploads** writes a WAV to your asset library, with the voice, speed and per-word timings kept on the record for captioning. It is marked as AI-generated and signed with a Content Credential in the WAV bytes ([why](/info/ai-features.html)).
- **Fix a saved clip.** Opening a saved clip in Lolly Script audio (`#/script?asset=<id>`) fills in its recipe. **Save changes to this clip** rewrites the same asset, so every document that uses the clip hears the fix; **Save as new clip** keeps both.

Where a device or browser has no speech support, the view says so, and the Utilities tab shows no Lolly Script audio card.

<!--i:eti-palette-->
## Colour

**Lolly Colour Lab** (`#/lab`) reports on one colour. `#/lab?c=<css colour>` opens the report on any CSS colour. The address follows what you pick, so a link reproduces the page you see.

The report runs in five steps:

1. **Set a colour** with the app's tabbed colour picker, or from your brand's own swatches.
2. **Plotted on a colour space**: four charts, measured against a comparison target you choose.
3. **Every notation**: the same colour written for each space, ready to copy, with a *clamped* mark where a space is too narrow to hold the colour.
4. **Tones and blends**: a perceptually even ramp through the colour, and a blend to a second colour at a step count you set.
5. **Displayable range and readability**: the gamut verdict, then contrast scores. APCA comes first because it models polarity, and WCAG second because people still have to report WCAG scores. A foldable grid scores every brand colour against every other, with a colour-vision simulation on top.

![Lolly Colour Lab reporting on Display-P3 red: the Set a colour step with the picker, its notation card and the brand's swatches, then the start of Plotted on a colour space](/t/url-shot?url=%2F%23%2Flab%3Fc%3Dcolor%28display-p3%25201%25200%25200%29&width=1440&height=1100&dpi=192&waitMs=2600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&walker=1&format=svg&dark=1&filename=util-colour-lab)

The colour is never collapsed to sRGB on the way in. `color(display-p3 1 0 0)` is described at its real chroma and gamut, not flattened to `#ff0000` and declared safe. Every swatch is painted from the value you wrote, so a wide-gamut display shows the real colour. A **This screen** panel at the foot reports the display the charts are judged against, read live and stored nowhere.

There is no export, canvas or CLI equivalent: copy the notations you need, or share the link.

::: details Your own ICC profiles
The comparison target is sRGB, Display-P3, Rec.2020 or a press profile you load yourself. A stored profile is a user asset, like an uploaded font: the storage meter counts it, a data export carries its bytes and *Clear all my data* removes the stored profile too. Its id comes from the file's own content, so a `&limit=icc:…` link matches the same profile on someone else's device. Two kinds of file are refused: one the parser cannot read, and one that no rendering intent can answer a gamut question for. This is also where you load the CMYK profile a PDF/X-4 export has to embed; see [URL Mode](/info/url-mode.html).
:::

**[Lolly Contrast](/t/contrast-check)** checks a text and background pair, or every pairing in the design system palette, against WCAG 2.1 and APCA, and shows how it reads to colour-blind viewers. **[Lolly Palette Lab](/t/color-palette)** grows a palette from one seed colour, with harmony accents, perceptual OKLab ramps and readability badges. It exports DTCG tokens and CSV.

<!--i:eti-table-->
## Spreadsheets

**Lolly Spreadsheet** (`#/data`) opens, reads and lightly edits a spreadsheet with no Excel, no LibreOffice and no internet. Drop or choose an `.xlsx`, `.csv`, `.tsv` or `.json`. A workbook with several sheets gets a tab bar for switching sheets. Cells are editable in place. **Download as** writes the current grid as CSV, Excel, JSON or TSV.

The grid draws only the rows in view and reuses them as you scroll, so a large file stays responsive. The viewer reads up to 200,000 rows, and the reader stops at two million cells. Where either limit applies, the banner above the grid says how much of the file you see.

**Lolly Spreadsheet shows values.** Dates, currency, percentages and fractions show as Excel formats them. A formula arrives as its last computed result, and a formula the file saved without a result is worked out.

::: warning A download keeps values only
Styles, merged cells, charts and every sheet but the one you download are lost in the download. The banner says this before you edit anything. Use Spreadsheet to read a file, fix some numbers and pass the data on, not to round-trip a formatted workbook.
:::

Nothing is uploaded or kept: the file stays in the page until you leave.

<!--i:eti-monitor-->
## Decks

**Lolly Rebrand** (`#/rebrand`) moves a PowerPoint or PDF deck onto your design system. It proposes each slide on the design system's own layouts, colours and typeface. You review each suggestion before the result opens in Lolly Design. **Keep the design** instead swaps only the theme, colours and fonts of a PowerPoint deck. Each deck stays on this device as a project, so you can finish a review later. [Rebrand a deck](/info/rebrand.html) walks through a sample deck.

The **Lolly Theme swap** tool opens as **Keep the design**: [its address](/t/rebrand-deck) goes straight there. An older link that carries its settings still opens the tool.

<!--i:eti-sparkles-->
## More utilities

- **[Lolly Screen Capture](/t/screencap)** takes a screenshot or recording of your whole screen, a window or a browser tab. Drag on the canvas to crop; the export keeps the exact pixels you captured.
- **[Lolly URL Screenshot](/t/url-shot)** captures any web page at any scroll depth, with custom CSS. In a browser it needs the [browser extension](/info/extension.html), which runs in Chromium-based browsers such as Chrome and Edge. The desktop app needs no extension.
- **[Lolly Annotate](/t/annotate)** marks up your own screenshot with arrows, boxes, numbered steps, callouts, a highlighter and a spotlight dim.
- **[Lolly QR Code](/t/qr-code)** makes codes and also reads them. Set **Mode** to **Scan** to read a QR code or barcode on your device, from the camera, an image or pasted text. Scan mode shows what a code carries (a link, Wi-Fi details, a contact or a product code) and copies first; opening, joining or adding takes a separate tap. Scan used to be a tool of its own, and an old Scan link still opens.
- **Lolly Claim** is now part of [Lolly Verify](#check-where-a-file-came-from): open your file there and choose **Add your credentials**. [The Claim address](/t/claim) opens Lolly Verify, and an older link that carries its settings still opens the tool.
- **[Lolly Countdown](/t/countdown-timer)** is a countdown with a live progress ring. Click to pause.
- **[Lolly Jump](/t/jump)** makes a one-link landing page with your links, heading, portrait and colours. The page lives inside the link you share.
- **[Lolly Sandbox](/t/sandbox)** runs pasted HTML, CSS and JavaScript, or a JSX or TypeScript component, in a private offline sandbox.
- **[Lolly Prompt Card](/t/prompt-card)** typesets a long prompt into one compact image for a multimodal model, since image input often costs less than the same words as text.
- **[Lolly Rondocode](/t/rondocode)** plays music you write as code while you type. Export the song as audio with Content Credentials, as stems or as a MIDI file of its notes, or keep its source.

---

**Related:** [Using Lolly](/info/using.html) for the tools and the gallery these sit beside. [Lolly Search](/info/search.html) for reaching any utility by name. [Export a file](/info/exporting.html) for what the tools themselves can write.
