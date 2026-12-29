# Export a file

Press **Export**, the left half of the **Export | Save** pill, choose a format beside the file name and press **Download**. The file is made on your device.

The file contains what you see on the canvas. The format menu lists only what this tool can make in this browser.

Most jobs need one of three formats:

| For | Choose | Because |
|---|---|---|
| A screen, a message or a slide | **PNG** | Every app opens it, and it keeps a transparent background when the tool offers one |
| A finished page, or anything printed | **PDF** | A true page size that prints as it looks; **Print PDF**, where a tool offers it, is the CMYK version for a press |
| Artwork that must stay sharp at any size | **SVG** | Vector shapes |

::: check Check the file at the size it will be used
Before you send the file, open it on the screen it was made for or print it at its real size.
:::

::: details Approvals and delivery with Lolly Work (optional)
An [organisation that runs Lolly Work](/info/organisation.html) can choose which formats and export settings its members see. Where approval is required, **Request approval** replaces **Download**. Follow the policy your instance shows.

Lolly Work can also deliver a file to configured S3, WebDAV and HTTP destinations, with approval steps, delivery receipts and an audit record. That delivery sends the file to the organisation's service. An ordinary download stays on your device. Personal Send destinations and organisation delivery are configured separately.

Operators set this up with the [organisation delivery guide](/info/work-delivery.html). For queued server renders and batches, see [CLI batch and automation](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

<!--i:eti-cpu-->
## How export works

Three paths produce a file. Most tools **render the canvas**. Text and data formats (HTML, Markdown, TXT, JSON, CSV, ICS, VCF) are **generated from the tool's content**. Privacy utilities such as *Lolly Strip Hidden Data* **transform the file you picked** on your device. The result has no canvas, watermark or added metadata.

![Three export paths converge on a finished file: render the canvas, generate text or data from content, or transform a picked file on device.](/info/diagrams/concepts/three-export-paths.svg)

A tool's author picks which actions the export panel offers. Quick Export leads with one primary download button, followed by a single everyday row and a quiet disclosure for library and batch actions:

- <!--i:download--> **Download *FORMAT*** (such as **Download PNG** or **Download SVG**) renders and downloads the file. Once the download finishes, the delivery line below keeps the actual exported file name (`name.ext`) visible alongside **Retry download**. If you cannot find the file afterwards, see [Find a file you downloaded](/info/find-your-work.html#find-a-file-you-downloaded).
- <!--i:photos--> **Copy** puts the output on your clipboard and switches to **Copied** only after the clipboard write succeeds (reporting a clear notice if the browser refuses clipboard access). Where a browser cannot copy images, Copy downloads the file instead and tells you.
- <!--i:folder--> **Keep editable** saves the current editable session to Projects without downloading a file.
- <!--i:link--> **Share** opens the Share dialog: a link that reproduces the design, a live preview of what the recipient sees first, quick-jump outcome pills, the on-visit toggles (fullscreen, export panel, download or copy on open) and an optional **Shortest link** that packs the state into a compact token (see [URL Mode](/info/url-mode.html)).
- <!--i:layers--> **More ways to save and reuse** folds out **Save to Projects folder…** (choose or create a project folder, or save a template), **Save output to Assets** (file the rendered image into your Assets library) and **Make many versions** (open this design as Row 1 in [Lolly Batch](/info/batch.html)).

**Send to**, a card in the export panel, sends the file to a service you connected. After a send to Google Drive, Nextcloud, an S3 bucket, Dropbox or OneDrive, **Create a share link** can make a link there with no second upload. The Share dialog's **Share through your cloud** section sends a `.lolly` file and makes its link in one step. The link panel shows who can open the link, where the file lives and when the link expires. **Links you've shared**, in the Share dialog, lets you stop sharing. Nextcloud links can have a password and an expiry date. S3 links last 1 to 7 days and cannot be stopped early. Lolly keeps no copy of the file and no sign-in token on a server. [Privacy](/info/privacy.html#every-network-request-the-app-can-make) lists what each service receives.

![A street map poster of Brisbane in the Beach colourway, with the export panel open beside the poster: file name, format, size and a record of the colourway](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

When a design embeds another tool's render, such as a Lolly Design image box holding a QR Code link, the parent's export draws the nested render. It stays vector in SVG and PDF and rasterises in PNG, JPG and WebP. The embedded render gets no watermark or provenance of its own; only the finished file does. HTML, Markdown and TXT exports cannot hold a composed render.

<!--i:eti-file-->
## Pick a format

The file name and the format menu sit together as one `name.format` pair, below **Download**.

![The file name form-poster next to the format menu, set to PDF](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.primary%257D%26waterColor%3D%2523ef9275%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D8%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522afternoon%2522%257D%26filename%3Dform-poster%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.filename-extension&walker=1&dark=1&css=.filename-extension%7Bpadding%3A14px%2060px%2014px%2018px%21important%3Bbox-sizing%3Aborder-box%7D&filename=exp-format-picker)

Start from where the file is going. Each card lists the formats that suit that destination.

::: figure exporting-format-chooser
Six destinations and the formats that suit each one.
:::

A wordmark set in your design system's face exports as SVG with every letter as an outlined path. The file stays sharp at any size.

Text in another language depends on the fonts you have. When a font in your design system has the letters, SVG and PDF draw them as outlines, shaped and in reading order, including right-to-left lines. When none does, Lolly uses a [fallback font](/info/fallback-fonts.html), and the export card shows that font. Text that no fallback font covers stays live text in an SVG, drawn by the viewer's own fonts. In a PDF, EPS or WMF, and in an EMF with **Outline fonts** on, that text becomes pictures. Those words look as they do on the page but cannot be selected or searched. The export card lists those scripts. Add a font with those letters to keep them as vector text.

![A six-sided pattern drawn with one winding line in violet, aqua and pale yellow](/t/url-shot?url=%2F%23%2Ftool%2Fgrowth%3FseedShape%3Dring%26symmetry%3Dradial-6%26seed%3D27%26density%3D34%26steps%3D150%26weight%3D7%26color1%3D%25237476e0%26color2%3D%2523b6f1f1%26color3%3D%2523fdec9e%26background%3D%252309141a%26_themes%3D%257B%2522%2522%253A%2522dark%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26full&width=1240&height=560&dpi=192&waitMs=5000&cropSelector=%23tool-canvas&walker=1&format=svg&filename=vt-wordmark-vector)

::: details Every format and what it is for
| You want | Use | Why |
|---|---|---|
| Crisp logos or artwork that scales | **SVG** | Vector: scalable, small and editable; an effect the vector export cannot draw is embedded as an image |
| Vector for Office and Windows apps | **EMF** | Pastes as editable vector into PowerPoint and Word, with live text; Google Drive opens it in Google Drawings |
| Vector for print and design apps | **EPS**, or **EPS (CMYK)** | PostScript vector for Illustrator and press workflows |
| Vector for cutting machines | **DXF** | Laser cutters, vinyl plotters and CNC: outline paths in millimetres |
| An editable slide deck | **PowerPoint** (PPTX) | Native editable text and shapes, with images and vectors kept extractable |
| An editable text document | **Word** (DOCX) or **OpenDocument** (ODT) | Paragraphs and headings a word processor can keep editing (Lolly Doc Studio) |
| A layout for InDesign | **InDesign IDML (static subset)** | Text, rectangles, ovals and images, one spread per artboard (Lolly Design) |
| An editable Penpot document | **Penpot** | Boards, shapes, text and linked tokens |
| A photo or general-purpose image | **PNG** (lossless) or **JPG** (smaller) | Universal raster |
| Smaller modern images | **WebP** or **AVIF** | Better compression, with transparency |
| Print | **PDF**, or **Print PDF** (CMYK) | True page size; CMYK for a press |
| Print raster for a press | **Print TIFF** (CMYK) | DeviceCMYK pixels for a RIP |
| Animated for the web | **GIF** | Plays everywhere; larger files |
| Animated with full colour and real transparency | **APNG** | Animated PNG: no palette limit |
| Animated, smallest file | **Animated WebP** | Full colour and transparency, smaller than GIF or APNG |
| Animated vector that scales | **Animated SVG** | Self-contained; loops in a browser or an `<img>`, at any size (Lottie Ad) |
| An animation that stays editable | **dotLottie** | Shapes, paths and outer transform keys from Lolly Design's timeline |
| A Premiere hand-off | **Premiere XML + media** | Timed clips and original media for Premiere (Lolly Design) |
| Video for social and sharing | **MP4** or **WebM** | Best quality for the file size (see [Video](#video)) |
| Captions | **SRT** or **VTT** | Timed text for a video player (Captions, Audiogram and Record) |
| Broadcast captions | **TTML** or **SCC** | IMSC1.1 timed text, or CEA-608 pop-on captions (Captions; see [Broadcast captions](#broadcast-captions)) |
| A training course | **SCORM (LMS)** | A versioned website, SCORM or xAPI package (see [SCORM](#scorm-course-packages)) |
| Rich text or an email signature | **HTML** | Pastes formatted into mail clients |
| A sendable email for a sending system | **HTML** or **TXT** | Table-based HTML with inline styles and a matching plain-text part (Email: Newsletter, Offer, Announcement; see [Email that sends](/info/create/email.html)) |
| A sendable email bundle with pictures | **ZIP** | Bundles `email.html`, `email.txt` and `images/` in one archive (Email: Newsletter, Offer, Announcement) |
| An animation that plays in a browser | **HTML** | A player in one file, from Lolly Design's timeline or Snippet (see [Video](#video)) |
| Plain content | **MD** or **TXT** | Text only |
| A calendar event | **ICS** | Imports into any calendar app |
| A contact card | **VCF** | Imports into address books |
| Structured data to re-import | **JSON** or **CSV** | Round-trips the tool's content |
| A favicon | **ICO** | Multi-size site icon; **ZIP** bundles several formats |
:::

### Transparency

Tools that support it offer a transparent background toggle, such as **No BG**. PNG, WebP, AVIF, SVG, APNG and Animated WebP keep transparency, and GIF keeps a hard edge. JPG and PDF are always opaque. TIFF flattens onto white, or onto black on the [HDR](#hdr-bright-colours) path.

<!--i:eti-crop-->
## Size and print units

Exports use the tool's native pixel size unless the tool offers **dimensions**. Then you set width, height and a **unit**:

- **px** (the default) is exact pixels.
- **mm, cm, in, pt** and **pc** are physical sizes. With a physical unit you also set **DPI** (300 by default). A **PDF** becomes a true page at that size. A **raster** gets the pixel count for that DPI and records the resolution. An **SVG** keeps the physical unit with a pixel viewBox.

For a higher-resolution raster, enter a larger width and height, or choose a physical unit and raise the DPI (pixels = size × DPI). Width `210`, height `297` and unit `mm` make an A4 page.

![The dimensions row set to 210 by 297 mm, with the DPI field revealed because the unit is physical](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

<!--i:eti-images-->
## Stills from a timed composition

From a timed composition, such as a [Sequence](/info/sequence-editor.html) timeline in Lolly Design, a still export takes **the frame at the playhead**. Park the playhead where you want the picture and export.

For more than one moment, use the **Frames** field beside the output size. It shows only for a timed composition and a still format (PNG, JPG, WebP, SVG or PDF). `1` gives the playhead frame. A higher number gives that many stills, spread evenly across the sequence:

- PNG, JPG, WebP and SVG come back as one ZIP: `<name>-01.png`, `-02.png` and so on.
- PDF comes back as one document with that many pages.

Each still comes from the middle of its slice of the timeline, so the first is never a half-faded entrance and the last is never the empty moment after the clips end.

::: figure exporting-contact-sheet
Frames: 4 cuts the sequence into four equal slices and takes the middle of each.
:::

Use Frames for a storyboard, a review contact sheet or a social carousel cut from a video edit. The count is capped at 64. Anything else typed into the field falls back to `1`. Each frame is an ordinary still, so credentials, the Imprint, physical units and DPI behave as they do for one export. An export link, the CLI and MCP ask for the same sheet with `cuts=` (see [Contact sheets](/info/url-export.html#contact-sheets)).

<!--i:eti-copy-->
## Many files at once

Lolly has three ways to work at volume:

::: cols
## A table becomes one document
A tool built to paginate a table input turns every row into a page. Paste a table from your spreadsheet to get one PDF. To fix rows, edit the spreadsheet and paste again. Battlecards is the reference tool. It is in the open-source `community` folder and is not listed on lolly.tools.
## A CSV becomes one file per row
**Batch** (`#/batch`) takes a CSV and renders one export for each row, such as name badges or certificates, delivered in a ZIP. See [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
## Several designs get one edit
**Lolly Multi-edit** opens several saved sessions side by side to make the same change in each. See [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together).
:::

A tool with several pages, such as Booklet, Print Sheet, Lolly Doc Studio or Lolly Markdown Slides, exports PNG, JPG, WebP, SVG and the other single-image formats as one file per page, in a ZIP when there are several. Print Sheet keeps its full sheet and cut marks at the chosen DPI.

From **Projects**, **Render folder** exports every saved session in a folder and its sub-folders as one nested ZIP. **Render selection** does the same for a multi-selection. One saved session renders to its own file. Projects can also share a saved session again as a tool link that reopens the session with the same settings.

<!--i:eti-pen-->
## Files that stay editable elsewhere

Some formats hand your work to another application as editable content rather than a picture.

### PowerPoint (PPTX)

Lolly Design, Lolly Markdown Slides, Booklet, Lolly Doc Studio, Lolly Chart, Diagrams, Flow Chart and Agenda export a PowerPoint deck, one slide per page. Each page is split into native objects that a colleague can edit and extract:

- <!--i:font--> **Text** becomes editable PowerPoint text boxes with the layout's font size, colour, weight, italics and alignment. A Lolly Design deck sets the brand typeface on every run of text, even without a slide master.
- <!--i:pentool--> **Vectors** such as logos and icons are embedded as SVG pictures, and PowerPoint can *Convert to Shape* on them.
- <!--i:photos--> **Images** come through as separate pictures at native resolution. A cropped hero keeps the full image behind the crop. Any filter or blend on an image is baked in.
- <!--i:layers--> **Backgrounds, borders and rules** become rectangle and line shapes. Circles, ellipses and pills from Lolly Design stay native, editable shapes.

![The export panel with PowerPoint chosen: one slide per page, text and shapes kept editable](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

Layout is approximate. Anything the walker cannot express natively, such as a complex filtered or masked region, is embedded as a picture. A deck has one slide size, taken from the first page.

PowerPoint is also a way in: [Rebrand a deck](/info/rebrand.html) moves a deck onto your design system, and [Import a design](/info/design-import.html) opens one in Lolly Design.

### Penpot

Most tools that export SVG also export a **Penpot file** (`.penpot`).

| What you made | In Penpot |
|---|---|
| Text | Editable text objects |
| Shapes, paths, gradients and images | Editable vector shapes |
| A colour or font from a design-system token | A live token link: edit the token and every shape that inherits it follows |
| The whole design | A reusable component in the Assets panel |
| A complex illustration or live canvas | An embedded image; the content around it stays editable |

From Lolly Design, each frame becomes a Penpot board. The design system's colours and typographies go into the Assets panel and its full token set into the Tokens panel. Penpot keeps its own copy. A token edited in Penpot comes back through the import in [Lolly Design System Setup](/info/brand-studio.html).

![The export panel with Penpot chosen as the format, beside a square social card](/t/url-shot?url=%2F%23%2Ftool%2Fcard%3Fkind%3Dmessage%26size%3Dsquare%26heading%3DDoors%2520open%2520at%252016.00%26body%3DForm%252C%2520Brisbane.%252017%2520July%25202027.%26style%3Deditorial%26ground%3Dlead%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26filename%3Ddoors-open%26options&width=1000&height=640&dpi=192&waitMs=2000&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22penpot%22%5D%3Bwait%3A800&walker=1&format=svg&dark=1&css=%23tool-sidebar%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&filename=exp-penpot)

To open the file, start Penpot, pick a project and choose **Import**. If you sign in to Penpot from the export panel, **Send to Penpot** imports the file for you.

### Word, OpenDocument and InDesign

**Lolly Doc Studio** exports **Word** (DOCX) and **OpenDocument** (ODT) with editable paragraphs and headings. The Word file sets the brand's fonts and text colour through the document's styles, follows the page size you choose and adds a PNG beside an SVG logo for apps that cannot draw SVG.

**Lolly Design** exports **InDesign IDML (static subset)**: text, rectangles, ovals and PNG or JPEG images, one spread per artboard. Supported inline formatting stays editable, images travel in `Links` and coordinates become InDesign points. Relinking, font substitution and changed wrapping may need attention. Effects, animation, composed stories and unsupported geometry stop the export with a report that lists them. IDML does not preserve the original document. Send PDF for finished artwork.

### Timelines: dotLottie and Premiere

From Lolly Design's timeline, **dotLottie** writes an animation that stays editable in Lottie tools; [Lottie animations](/info/sequence-editor.html#lottie-animations) lists what it keeps. **Premiere XML + media** packages timed clips and their original media for Premiere; see [Premiere XML exchange](/info/sequence-editor.html#premiere-xml-exchange).

### SCORM (course packages)

Course export is off until you turn on **Training and courses** under Settings → Preferences → Additional options.

Then choose **Export course** from a supported tool, a project folder or a selection. In Lolly Design, choosing **SCORM (LMS)** and **Download** opens the same course workflow. Lolly saves the work, shows the course content and order for review, then opens the module and its export dialog.

- <!--i:layers--> Choose a rendition for each source: still pages, motion as video, audio or a downloadable resource. Add lesson text and reading alternatives in the module.
- <!--i:clock--> Preview the learner player and review descriptions and captions. Motion, including silent animation, is included as video.
- <!--i:document--> Choose Website, SCORM 1.2, SCORM 2004 4th Edition or an experimental xAPI target. Check the content and ZIP size, then save and download the checked version.
- <!--i:check--> Completion requires acknowledging every required lesson and choosing Finish.

![The export panel on a Lolly Design deck with SCORM (LMS) chosen](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Ftemplate%3Dfeature-tour%26format%3Dscorm%26options&width=1440&height=900&dpi=192&waitMs=3500&css=.fc-insp%7Bdisplay%3Anone!important%7D.edge-dock-slot--fill%7Bflex%3A1%201%20auto!important%3Bheight%3Aauto!important%3Bmax-height%3Anone!important%3Boverflow%3Avisible!important%7D.export-popup.is-floating%7Bheight%3Aauto!important%7D.export-popup-body%7Bmax-height%3Anone!important%3Boverflow%3Avisible!important%7D&drive=click:.edge-dock-tab%3Ahas-text%28%22Export%22%29;wait:600&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-scorm)

The package holds its finished content and needs no Lolly account. Put a Website ZIP on an HTTP(S) host; import an LMS ZIP unchanged. Test the destination before you share the course. For a course built from several saved creations, see [Create a training course](/info/training-creators.html).

### Broadcast captions

The Captions tool can also export **TTML** and **SCC**. Both are written from the same cue list as the SRT and VTT files, so the words and times match.

- **TTML** is the IMSC1.1 Text Profile, with media-time clock times and one bottom-centre region. It carries no per-caption colour, font or position, because Lolly's captions hold a start, an end and text only.
- **SCC** carries CEA-608 pop-on captions on channel 1 at 29.97 frames per second with drop-frame timecode. It supports the basic North American characters plus the special and extended ones. If a caption has a character that is not in the set, the export stops and says which character. Each caption wraps to 32 columns and at most 15 rows. A caption that cannot load before its start time is delayed by a few frames.
- Roll-up and paint-on captions are not written.

::: note SCC has not been checked in a broadcast tool
Nor has it been tried on a hardware decoder. Test a file in your own pipeline before delivery.
:::

### DXF (cut files)

Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Street Map, Wayfinding and Wordmark export **DXF**, the AutoCAD R12 interchange format that laser cutters, vinyl plotters and CNC software read. Geometry is written as outline paths in millimetres and text is outlined. Colour maps to the nearest AutoCAD Color Index, which usually drives the cutter's operation. DXF is line art only: a photographic or filtered region has no cut path and is dropped with a warning. Use SVG or PDF to keep raster content. Text that no font covers, not even a [fallback font](/info/fallback-fonts.html), stops the export with a message that quotes the text.

A Street Map design is all strokes, so every road and canal becomes a cut path.

::: showcase
![A Street Map render of Paris in ink on cream - pure line art, so every stroke survives the trip to a cutter](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Scroll, and the camera pulls back through the geometry: seven paths and no pixels. A cutter reads the same file.
:::

<!--i:eti-stamp-->
## Print

**Print PDF** writes CMYK against a named press condition, **Coated FOGRA39** by default. Brand swatches with measured ink values keep those values. Other colours are converted through a press profile: Lolly's own Coated FOGRA39 profile by default, or your own profile when you choose its **Embed** row. Greys and black stay on the black plate alone, so small type cannot misregister. FOGRA51, SWOP and GRACoL use a standard device conversion. Black type also overprints the colour under it, so a slightly misaligned press leaves no white edge round the letters. **Print TIFF** writes DeviceCMYK pixels for a RIP. The Colour profile control drives both ([Colour profiles](#colour-profiles)). Print TIFF and **EPS (CMYK)** separate colours through the same press profile as the Print PDF.

**Print marks & bleed** has its own card on the print formats: the bleed in millimetres plus Crop, Registration, Bleed, Colour bars and Stamp details. Stamp details prints the date, the tool and your name in the margin. A name or tool name in letters the margin font lacks, such as Arabic, Chinese, Cyrillic or an emoji, is drawn as a picture in the same grey. The export card lists those scripts.

Some tools, such as *Booklet*, build a **multi-page PDF**: a cover, content that flows onto as many pages as it needs and a back page. Each page is a true portrait PDF page in A4, US Letter or A5. You can force any block onto a new page. These are RGB documents without crop or bleed marks; those marks belong to the single-page Print PDF. A Lolly Design PDF can also be a **Notes handout**: a portrait page for each slide with its speaker notes underneath.

**Before you export.** A **Before you export** card at the foot of the panel shows what a print shop will see: format, size and bleed, trim and bleed areas, ink coverage, plate counts and page count, with a verdict beside its heading. The card never blocks an export. Lolly Design always shows the card with its own checks, including the design system's house rules layer by layer and the writing signal for the document's text ([Before you export](/info/design.html#before-you-export)). Lolly Design adds these print checks when **Print preflight** is on. In other tools, turn on **Print preflight** under Settings → Preferences → Additional options. It is off by default, and a Lolly Work deployment can turn it on for its members.

**After you export.** Lolly reads the finished file back and compares it with what you chose: format, pixel or page size, clip length, a transparent background, CMYK colour, HDR, Content Credentials and a PDF or ZIP password. Anything that differs is written on the export card. Each measurement comes from the file, never from the setting. A property the file cannot answer is not counted as a match. The command line writes the full comparison with `--export-report` (see [Render with the CLI](/info/cli-rendering.html)).

::: details PDF accessibility checks from the command line
**PDF accessibility checks.** For a PDF, the command line also lists 32 accessibility checks in the `--export-report` file, under `pdfAccessibility`. Each check has an id, a plain description, an outcome and where in the file it found a problem:

- **Passed**: the check looked at something and found nothing wrong.
- **Failed**: the check found a problem. Its page numbers or tags are listed.
- **Not applicable**: the file had nothing of that kind to look at, such as table checks in a file with no tables. This says nothing about the file.
- **Needs a person**: six checks cannot be judged by a program (reading order, colour contrast, flashing, scripts, time limits and repeated links).

The list is not a verdict. It does not say a PDF meets PDF/UA or that people who use assistive technology can use the PDF. A person still needs to check the file with a screen reader. Lolly's own PDFs fail the tagging checks today, because the exporters write no tags yet. The check reads the file on your device and changes nothing. Files that need a password are named as unchecked, not passed. To check a PDF you were sent, drop it into [Lolly Strip Hidden Data](/info/utilities.html), which shows the same list under **PDF accessibility checks**.
:::

Lolly Design's inspector checks and the brand comparison in Lolly Design System Setup look at the design. These two cards look at the file.

::: details Cost from a rate card
Below preflight, a cost card turns the same counts into money, even when the preflight card is off. It needs two things: a job a price list can price (plates, sheets, area, pages, variant rows or output files, so a plain logo PNG never shows the card) and a **rate card**, a JSON price list from your printer. A default build carries no rate card and has no in-app way to load one. A rate card arrives as a catalogue asset a deployment ships, or through the optional rate-card extension a self-hoster or control plane switches on. With no rate card, nothing is shown.

Every figure is a rate you supplied times a quantity Lolly counted, such as `4 plate × €35.00`. The total shows its source: the issuer on the card and the date of its rates. There is no default currency and no placeholder price. What the file says about itself stays reported speech: *"The file says: … Lolly has not verified this."*

When a figure cannot be worked out, the table is withdrawn rather than filled in:

- Lines the card does not price mean **no total at all**, only a headline saying how many are unpriced.
- A quantity that is a ceiling carries **"up to"** into its subtotal.
- Rates past their valid-until date show **counts only** until you press *Use these rates anyway*; the expiry date then stays with the figure.
- Opened through a **link**, money stays hidden until you ask for it on this device. The CLI takes `--rate-card=<file.json>` as a local file and never as a link parameter.

The card is stripped from every export stage and never changes the file. It is arithmetic, not a quote. Only your printer can quote.
:::

<!--i:eti-film-->
## Motion and sound

### Video

Animated tools export **MP4** and **WebM**. A shared `?format=` link that asks for a container this browser cannot make falls back to the other, with a matching file name. **Start after** holds the canvas still so animations and fonts settle before recording. **Duration** sets the length of the finished clip. **Motion blur** (Off, Draft quality, Standard or High, with a **Shutter angle**) blurs fast movement and makes the render slower. Where the browser supports it, **Record live** records the on-screen preview in real time through a screen share.

![The timing settings for an animated export: Start after, Duration, Motion blur with its Shutter angle, and Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

**Quality** chooses Smaller file, Balanced or Best quality. **Advanced** opens **Codec**, **Frame rate**, **Rate mode** and **Hardware acceleration**. Where a tool has captions, **Captions** chooses an **Embedded track** or a **Sidecar .vtt + .srt** beside the video. A link carries the quality, codec, frame rate, duration and start delay as `vq`, `codec`, `fps`, `seconds` and `wait` ([URL parameters](/info/url-parameters.html)).

For long MP4 or WebM exports, Lolly streams frames at the selected rate when the browser can encode the requested tracks. If buffered recording lowers the rate or shortens the clip, the export reports the change.

A tool can lay a **music bed** under the clip: an audio asset looped or trimmed to the clip length, with fades, volume and ducking under the footage's own sound. The recording tools carry their live audio into the file.

A Lolly Design click deck can also export as a video. **Export slides as video** in the Present menu opens the export sheet on MP4. Each slide plays for its own dwell, or for the export sheet's Duration when it has none. The deck's slide transition plays between slides as a dissolve. The document does not change.

**HTML** from a timed Lolly Design document, or from Snippet, is a player in one file: play, seeking and sound controls over the animation, with its supported fonts, images and sound embedded. The file plays offline. A Lolly Design film with scenes adds a menu of its scenes. A sequence that holds a video, Lottie or 3D clip cannot export as HTML yet; export the sequence as video.

### Animated images

**GIF** plays everywhere and suits chat and email; it is larger and has fewer colours than video. **APNG** and **Animated WebP** keep full colour and transparency. **Lottie Ad** also exports **Animated SVG**: vector frames with embedded CSS keyframes that scale to any size and loop in a browser tab or an `<img>` with no codec. Its text is outlined. It uses a lower default frame rate because each frame is heavier than a bitmap. All of these are silent.

### Audio

Some tools export sound on its own. **Lolly Audiogram** records a microphone take with a live level bar, or takes a clip you bring, and saves the sound as **MP3**, **WAV**, **M4A (AAC)** or **Opus**, encoded on your device. `wav`, `mp3`, `m4a` and `opus` are ordinary format ids, so an audio export is as shareable and scriptable as a PNG.

Trimming an uncompressed WAV keeps its sample rate, channel layout and bit depth. With volume unchanged and fades off, the excerpt contains the original samples.

The asset picker accepts many audio formats for a music bed, from MP3 and FLAC to MIDI and tracker modules; [Formats](/info/formats.html) lists them.

<!--i:eti-palette-->
## Colour and HDR

Lolly reads every modern CSS colour, does its colour maths perceptually and writes each file in a space a reader can open: sRGB for screens, CMYK for print and Rec.2100 PQ for HDR ([Colour in the engine](/info/colour-engine.html)). A Lolly Design document set to **Wide colour / HDR** follows its own rules: see [Wide colour and HDR editing](/info/hdr-editing.html).

### Colour profiles

Exports are tagged with a colour profile, so colour-managed apps such as print shops, Photoshop and browsers read the colours as you saw them. Thumbnails and previews skip the tag to stay small.

- **PNG and JPG** carry an embedded **sRGB** ICC profile, the space the preview is drawn in. The pixels are tagged, not re-encoded.
- **Print PDF (CMYK)** declares its press condition in its *OutputIntent*, telling a print shop how its CMYK inks are meant to be read.
- **Print TIFF (CMYK)** writes untagged DeviceCMYK pixels and records the press condition in its TIFF metadata. A TIFF cannot embed a press profile, so an **Embed** row records only that profile's name.
- **TIFF (RGB)** is the uncompressed sRGB version for archive or an editor round trip. Both TIFFs are desktop-only, because browsers cannot preview a TIFF.
- **SVG**, **EMF**, **EPS** and **DXF** are vectors with no embedded profile: SVG's colours are sRGB, EMF and EPS use device RGB, **EPS (CMYK)** writes DeviceCMYK and DXF uses the AutoCAD Color Index. SVG, EPS and DXF outline text to paths by default; `_text=live` or `--text=live` keeps `<text>` in SVG. EMF keeps text live and editable in Office and Google Slides and outlines only the runs the format cannot express. The export panel's **Outline fonts** option forces paths everywhere, like `_text=outline` in a link and `--text=outline` on the command line. Outlined and pictured text runs in vector PDFs carry invisible searchable text behind the glyphs so search and copy still recover the words, translucent layers and groups paint as vector PDF transparency groups without rasterising the page, and supported vector PDF pages emit a structure tree (`/StructTreeRoot`, `/MarkInfo`, `/Lang` and `/Title`) for tagged-PDF readback. SVG also reproduces CSS box shadows, inside and out.

::: details PDF/X-4 and your own press profile
Lolly ships one CMYK profile, fitted to Fogra's FOGRA39 characterisation data and released under CC0, and converts colours through it for the default press condition. The profile is not embedded, because it is ICC version 4.3 and PDF/X-4 accepts versions up to 4.2. A named press condition therefore writes the output intent without claiming PDF/X-4 conformance.

Load a CMYK profile of your own and choose its **Embed** row in the Colour profile control. It is embedded as the file's *DestOutputProfile*, and the PDF claims PDF/X-4 whenever the rest of the file allows. The press condition it declares is read from that profile: a registered name where the profile proves one, or `Custom` under the profile's own name.

Three things withhold the claim while keeping the output intent: RGB artwork the CMYK pass could not convert, the `prov` proof-margin credit text (drawn in a standard font that is not embedded) and a **Strong** password, since PDF/X-4 forbids encryption. Every PDF also carries PDF/X-4 metadata: page boxes, XMP, a document ID and an sRGB output intent with its profile.
:::

### Spot inks as process

A design system can give a colour a spot ink, such as a Pantone or HLC colour. The **Print PDF** then prints that colour on a plate of its own. Lolly Demo gives every colour a spot ink except its whites, Sugar and Daylight, and its black, Void. A Print PDF made in Lolly Demo prints most colours on spot plates and black on the black plate.

For a plain four-colour file, tick **Print spot inks as process** in the export panel's Profile card. Each spot ink then prints with cyan, magenta, yellow and black, using the CMYK build the design system gives that colour. A colour with no build of its own takes the press profile's conversion, like every other colour in the artwork. The file then has only the four process plates. The choice is off by default. The panel shows the box for **Print PDF** only, and only when the design system gives a colour a spot ink.

A finish is not an ink. Foil, emboss, deboss, spot varnish, soft touch, die cut, crease and perforation keep their own named plates with the box ticked, because a finish printed in process would put its black mask on the page.

The **Before you export** card and `lolly preflight` count the plates the file will have. With the box ticked, they count the four process plates and any finish plates and say that the spot inks print as process and add no plates. With the box clear, they count up to one spot plate for each spot ink the design system gives. A rate card prices those counts, so it never prices a spot plate the file will not have.

The **Print TIFF** and **EPS (CMYK)** have no named plates, so they print every ink in process with or without the choice. For those two formats the card and `lolly preflight` count the four process plates and never a spot or finish plate. A finish goes into them as its black mask on the black plate, and the card reports that as an error.

A link asks for the same file with `_spots=process`, the command line with `--spots=process`, the [MCP server](/info/mcp.html) with `spots: "process"` and the terminal app with its **Spot inks** row. Nothing about the choice goes into the file: only the inks change.

### A finish from the artwork

The **Finish** card adds a plate for foil, spot UV, emboss, deboss or soft touch to the **Print PDF**. Choose the finish, then where the finish goes: the whole artwork, its light areas, its dark areas or one colour. For light and dark areas, **Threshold** sets the lightness where the plate starts, from 0 (black) to 100 (white). For one colour, a higher threshold takes in more colours near the one you picked.

The artwork prints unchanged. The plate is one more named separation that overprints the artwork, such as `Foil` or `Spot UV`, and the PDF's keywords list each plate. A printer who cannot use the plate sees solid black where the finish would go, never a colour that looks like part of the design. The plate is read from the finished artwork page, so the two match. With bleed on, the plate runs into the bleed as the artwork does. A part of the artwork that is see-through never takes the finish. When no part of the artwork matches, the file has no finish plate.

The card is set to **None** by default and shows for the Print PDF only, because no other format has named plates. A design system can also declare a swatch as a finish; that plate follows the swatch's colour wherever the artwork uses the colour, and both kinds of plate can be in one file. The Finish Preview tool shows how a finish will look on a picture before you order the print.

A link asks for the same plate with `_finish=`, for example `_finish=foil:dark:50`, and the command line with `--finish=foil:dark:50`. [Print-ready output](/info/url-export.html#print-ready-output) has the full form.

### HDR (bright colours)

The export panel's **HDR** card brightens ordinary artwork for HDR screens. To keep HDR originals through editing, see [Wide colour and HDR editing](/info/hdr-editing.html).

An ordinary export is sRGB: a saturated brand colour is as bright as the screen's normal white. An HDR display can go brighter. The **HDR** card boosts your brand colours and white text toward peak brightness. Dark areas stay dark.

![The HDR card in the export panel, switched on, with the White / Reach / Dark lift / Focus dials revealed under it](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26format%3Dpng%26hdr%3D1%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-hdr&walker=1&dark=1&filename=exp-hdr-card)

- **Formats.** PNG, JPG, AVIF and TIFF. WebP is 8-bit with no working HDR decode path, and vectors and PDF have no HDR model.
- **Off by default**, because it changes the pixels. Tick the card, or pass `hdr=1` in a share link.
- **The dials.** **White** (the peak-brightness ceiling, 400 to 2000 nits), **Reach** (how far down the tones the glow spreads), **Dark lift** (how much the darks brighten; `0` keeps them dark) and **Focus** (how much colour richness the boost keeps). They travel as one value: `hdr=1600-60-0-50` is White 1600, Reach 60, Dark lift 0 and Focus 50.
- **What is written.** PNG gets 16-bit Rec.2100 PQ with a `cICP` chunk. JPG is an ISO 21496-1 gain-map JPEG: an ordinary SDR picture plus an appended gain map. AVIF gets a rewritten `colr` box. TIFF gets PQ pixels with a generated ICC v4 profile carrying a `cicp` tag. TIFF flattens onto black, because white is the 10,000-nit code in PQ and would put a halo round every edge. The boost follows perceptual (OKLab) lightness and keeps hue, so a brand green gets brighter, not minty.
- **Where the glow shows.** Colour-managed viewers on an HDR display: Preview, Quick Look and Safari on Apple devices, or Chrome on an HDR monitor. An SDR screen shows a normal image.
- **From the terminal.** `--hdr=1` with `--export=png` or `--export=jpg` writes the same PNG and gain-map JPEG on the [CLI](/info/cli.html) from the same engine encoders, with no browser. AVIF and TIFF are web exports only for now.

::: warning Many platforms strip the HDR signal
A platform that re-encodes uploads can leave the image dark or washed out. Use HDR where you control the destination, such as your own site, a video wall or a deck on a bright panel.
:::

<!--i:eti-badge-check-->
## What travels with your file

A finished file can have several records. Some are beside the pixels and disappear when the file is re-saved, screenshotted or stripped. Two marks live in the pixels.

::: figure exporting-what-travels
Where each record lives, whether it is on by default and which link parameter controls each one.
:::

The export panel puts **Licence**, **Source credits**, **Password**, **C2PA Credentials**, the **Lolly Imprint** and the **Durable credential** in one **Content protection** group that shows only the cards the chosen format can use. The group opens by itself when a link or document already declares a licence, or when a source needs your decision. The **Design system** card stays outside the group, in view on every export.

![The Content protection group opened on a PNG export, showing only the cards that apply to it](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26format%3Dpng%26imprint%3D1%26options&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=.export-protection&dark=1&filename=exp-content-protection)

### Provenance & watermark

Where the format has the fields, exports carry **provenance metadata**: the software, the source, the tool's name and your profile credit line, written into PNG iTXt, JPEG EXIF, PDF info, SVG `<metadata>` or a GIF comment. It records authorship only. Nothing is uploaded. **Experimental** tools also stamp a visible watermark. The host applies the watermark, so editing the tool cannot remove the mark.

**The Lolly Imprint** is an invisible pixel watermark, **on by default**. It survives recompression, so a copy can still be recognised as Lolly-made. It is a hint, not a cryptographic guarantee, and it carries no personal data. It is written in JPEG XL, PNG, JPG, WebP, AVIF, TIFF and BMP, and in the rasters Lolly renders into a PDF or PPTX, never in an image you embedded. Untick **Lolly Imprint** or pass `imprint=0` to leave the Imprint out. AVIF survival through re-encoding is not calibrated yet. [Lolly Verify](/#/verify) detects the Imprint on your device; see [The Lolly Imprint](/info/what-verify-checks.html#the-lolly-imprint).

**The Durable credential** writes Lolly's id into the pixels with an on-device neural model in the TrustMark format, so the "made with Lolly" link survives a metadata strip and a re-encode and can be read by TrustMark-aware tools. It is **off by default**, because it costs a neural pass per export and a one-time model download. It covers PNG, JPG, WebP, AVIF and TIFF. Tick it in the panel or pass `durable=1`. The desktop and mobile apps hide the card, because they have no origin to fetch the model from offline.

**Licence.** Choose how others may use your work: *None (all rights reserved)* by default, CC0 1.0, the Public Domain Mark 1.0 or a Creative Commons 4.0 licence (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND, BY-NC-ND). The licence name and a link to its deed go into the file's licence metadata (EXIF, XMP and RIFF where the format has them) and its Content Credential. The choice is saved with the document and travels in a link as `licence=`. Lolly writes the licence you chose. Lolly does not check or enforce the terms. A tool with its own licence field, such as Claim, keeps that field instead.

### The design-system record

An export records the design system that made the file: its name, the published version it was drawn from (when that is not the working version) and the [colourway](/info/colourways.html) it was drawn in. Any other theme choice a design system declares, such as a density, is recorded the same way. The light or dark choice is left out, because the picture already shows which one was used.

**You see the record before anything is written.** The **Design system** card, ticked by default, shows the exact words the file will carry, such as *Records: Acme · Colourway: Beach*, and the description. A design system's name is whatever its owners typed, and the card shows the name as written. Untick the card to leave the record out of that export. Lolly Design's document panel lists the same words under *Embedded in exports*.

**The description gives the colourway beside the tool.** With the card ticked, *"Made with https://lolly.tools : Chart"* becomes *"Made with https://lolly.tools : Chart (Beach colourway)"*. The design system's own name stays in the record, not the description. A description with no tool name, or one a tool writes from its own inputs, is unchanged. A tool that ignores colourways through `tokenAxes` records none, and the PDF proof credit (the `prov` print mark) follows the same rule.

::: details Brand skills, brand pages and partner companies in the record
**Brand skills that guided an agent.** When an agent made the piece and named the [brand skills](/info/brand-skills.html) it read and followed, the record also lists each skill with its revision, such as *Guided by: acme-brand 1.0*. The words mean that the skill guided the work. Lolly does not test the piece against a skill. Only the agent's own statement adds the list. Today that is the `brandSkills` argument of the [MCP server](/info/mcp.html)'s `lolly_render`, so a piece made in the app or from a share link carries none. The Content Credential holds the list as `brandSkills`, one JSON value with each skill's id, name, revision and SHA-256 hash. The XMP packet and the SVG metadata hold the same value as `lolly:BrandSkills`. A PDF written from the record gains one keyword per skill. The description is unchanged. An internal skill's text is never recorded. The same switches leave the list out with the rest of the record: the **Design system** card, `_madewith=0`, `--no-madewith` and `madeWith: false`. When the MCP server draws the file in a browser (a PDF, a JPEG and the other formats its browser-free path cannot write), the file's own metadata holds no list. Only a Content Credential can hold the list there. Pass `c2pa` to keep the record. Without a credential, the render warns that the brand skills were not recorded.

**The brand page, when its publisher opts in.** A design system's publisher can choose to record the address of its [brand page](/info/brand-page.html#lead-back-from-your-files) on exports. The setting is per design system and off by default. The card then adds the address to the same line, such as *Records: Acme · Colourway: Beach · Brand page: https://acme.example/brand/acme/*. Unticking the card removes the address with the rest. The record holds the address and nothing else about the page. Nothing else in the file changes. A design system with no address writes the same file as before.

**The address does not travel with a pack.** A record in a signed file reads as the signer's own. An address must not switch itself on for someone who did not choose that address, and a pack must not be able to point other people's files at a page of its choosing. A `.lolly` pack, a copy or fork of a design system, **Try these colours**, a restored backup and a tokens file given for one run all arrive with the setting off. You can turn the setting on yourself, with an address you type. A managed design system is the one exception: it keeps the address its manager set in the source tokens. [Lead back from your files](/info/brand-page.html#lead-back-from-your-files) has the details.

**The partner company, in a Lolly Work partner programme.** A piece made for a partner company records the company and its programme on the same line, such as *Records: Acme · Colourway: Beach · Partner: Northwind IT (Resellers, EMEA)*, with the revision of the company's details in the file. The record holds no person, contact details, address or currency. With the company's partner kit attached, the line adds the kit's revision, such as *, kit revision 2*, and the credential holds the kit's id and revision, never its colours or rules. Unticking the card removes the partner with the rest of the record. A PDF gains the keyword *Partner: Northwind IT*, and [Lolly Verify](/info/what-verify-checks.html#partner) shows the record as **Partner** ([The partner record in files](/info/manage/partner-programmes.html#the-partner-record-in-files)).
:::

**Reading the record back.** [Lolly Verify](/#/verify) lists the record as **Design system** in a file's credential details and any brand skills as **Guided by**. A brand page appears on its own, as [the signer's record of an address](/info/what-verify-checks.html#brand-page). *Recreate with these settings* reopens the tool in the recorded version and colourway. The link opens with the recorded design system when this device holds one with the same id and name; otherwise it opens with your active design system.

::: details What is written where, and which runs leave the record out
| Where | What is written |
|---|---|
| Content Credential | `designSystem` (the id), `designSystemLabel`, `designVersion` and `themes` in the `tools.lolly.export` assertion, each a plain text value; `themes` is a JSON list of the choices. `brandPage` when the publisher opted in |
| PNG, JPEG, WebP and JXL | The same values as `lolly:` properties of the file's XMP packet, in the namespace `https://lolly.tools/ns/export/1.0/`. `lolly:BrandPage` when the publisher opted in |
| SVG | The same `lolly:` properties inside the `<metadata>` block |
| PDF | Keywords such as *Design system: Acme*, *Colourway: Beach* and, when the publisher opted in, *Brand page: https://acme.example/brand/acme/* |
| Every format with a description field | The description, with the colourway beside the tool |

The card appears only when there is something to record and the format can hold the record. CSV, JSON, a calendar file and other text or data formats hold no metadata, and EPS, EMF, DXF and BMP have no field for the record. HTML, Markdown and CSS hold the record only in their Content Credential, so for them the card shows no description line and hides while **C2PA Credentials** is off. A field the design system does not give stays out of the file.

A share link turns the record off with `_madewith=0` ([URL parameters](/info/url-parameters.html)). The command line takes `--no-madewith`, the [MCP server](/info/mcp.html)'s `lolly_render` takes `madeWith: false` and the terminal app's export panel has a **Design system** row. The command line prints the words a finished file carries on standard error, for a tool render and for each file `lolly run` exports from a saved Lolly Design session. An MCP render prints the words beside the file. Both read the words back from the file. A PNG the command line draws without a browser carries no file metadata, so its record travels in the credential only. On-device utilities add no metadata.

Runs with no **Design system** card leave the record out: a Lolly Batch run, a folder exported from Projects and a 3D collection export, and in the terminal app a CSV batch, a Projects folder or selection export and the render-everything view. Export one file from the tool to record the design system.
:::

### Content Credentials (C2PA)

Exports can carry **Content Credentials**: a signed [C2PA](https://c2pa.org) manifest that records what made the file, when and where, bound to a hash of the file's bytes so any later edit is detectable. Lolly writes standard manifests that any C2PA reader can inspect.

![The C2PA Credentials card, ticked, with the credential lifetime next to the checkbox](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26format%3Dpng%26c2pa%3D30%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-c2pa%5Bdata-c2pa-only%5D&walker=1&dark=1&filename=exp-c2pa-card)

- **On by default.** The **C2PA Credentials** card is ticked for nearly every tool. Untick it for one export, or pass `c2pa=off` in a link. The file then has no credential, and an SVG that inlines credentialed artwork, such as a catalog logo, loses that artwork's credential too. The Lolly Imprint and the file's other metadata stay. A tool can opt out in its manifest.
- **Formats.** PDF (RGB and Print), PNG and APNG, JPG, GIF, SVG and SVGZ, TIFF (RGB and Print), WebP (still and animated), AVIF, MP4, WebM, HTML, Markdown, CSS and the audio containers MP3, WAV, M4A, OGG/Opus and FLAC. A ZIP stamps each supported member, which is how an Animated SVG gets a credential. MP4, AVIF and M4A use the standard BMFF binding and MP3 its ID3v2 mapping, so `c2patool` and other readers verify them. WebM and OGG/Opus have no standard mapping yet, so Lolly carries the manifest as a Matroska attachment and an OpusTags field, which Lolly's own verifier checks. An SVGZ is a compressed SVG. The C2PA specification defines no compressed form, so the credential is written into the SVG before compression. Lolly's verifier reads the file as it is; `c2patool` reads the same credential once the file is decompressed (`gunzip`). ICO, EPS, EMF, DXF, BMP, PPTX, the Office formats and the other text and data formats have no C2PA container.
- **What it records.** The tool and app that made the file, the signing time and the shell that exported the file. For a Lolly Design page exported as an image, SVG or PDF, the renderer that drew the page (`route` in the `tools.lolly.export` assertion: `gpu` for the GPU page renderer, `operations` for the drawing operations written as vectors, `compatibility` for the browser's own renderer) and that renderer's version (`renderer`: the GPU recipe, `design-draw-v` and its version, or `dom-to-image` and `dom-walker`). The [design system and colourway](#the-design-system-record) while the **Design system** card is ticked. The active settings: menu choices, numbers, switches and colours as they are, and anything typed (titles, names, notes, links and dates) only as a fingerprint, so the words are not in the file. Profile-bound fields, inactive controls, browser versions and operating-system details are left out. Your name and email appear as the author only when **Use my details to create** is on under Settings → Preferences → Your details. Sources an export places travel as ingredients. Each picture on the page that carries a Content Credential of its own is recorded as a component of the page, with that credential and any AI source type it declares. This is true in a PNG, JPEG, WebP, AVIF, TIFF, SVG or PDF, and in a GIF, APNG, animated WebP, MP4 or WebM when the picture is drawn in at least one frame of the exported range. The one picture a tool such as Darkroom, Filter or Asset Export changes is recorded as the file's parent instead, opened first and followed by what the tool did to the picture. Other ingredients are [credited works](#source-credits) such as emoji and [saved tunes](/info/generated-music.html#what-a-track-records) in a video or audio export. Each saved tune has its name, the licence when the tune records one, the SHA-256 of its recipe, the engine version and algorithmic media. A saved tune's maker (the profile name it was saved with) is added only while **Use my details to create** is on, like your own name. Only then does the export panel show the maker before you export.
- **The recording behind a sound clip.** A clip cut with [Start from a recording](/info/batch.html#start-from-a-recording) records the recording's file name, the SHA-256 of its bytes and the start and end of the cut. A credential the recording already has travels with the clip. If that credential does not pass the check, the clip records that instead. The words, the speakers and the file's folder are left out, and nothing is stated about how the recording was made unless its own credential does. An audio or video export that plays the clip as its own sound carries the same record, and the export panel shows the recording's name before you export.
- **An approval, when one was recorded.** A file approved through [Lolly Work](/info/work-approvals.html#review-an-exported-file) can carry a second, signed record over this credential: the approval id, the date of the decision and the digest of the file reviewed. It has no names, emails, groups, comments or chain names. It is ticked by default in the request dialog and can be unticked for one request or turned off for an instance. It records that a signer stated a decision. It does not say the work meets any standard.
- **What it was asked to do, for a file made from an [intent](/info/visual-intent.html#what-goes-in-the-file).** The purpose, surface, tool, language, rules and vocabulary versions and the intent digest. Occasion, audience, region and the prompt are fingerprints only, unless the person or agent running that render asks to record the prompt's words. Only a render that started from an intent carries this record. The run says what it recorded, and the record can be left out.
- **What recipients see.** C2PA tools such as Adobe apps, `c2patool` and contentcredentials.org/verify read the manifest and show the claim. Lolly signs with a key made on your device, not a certificate from a trust list, so viewers report an *unverified* credential. The structure and tamper evidence are valid, but nobody vouches for the signer. To change that, enrol a **verified identity** under Settings → Preferences → Content Credentials; see [Content Credentials Identity](/info/content-credentials-identity.html).
- **Checking a file.** Drop any file on [Lolly Verify](/#/verify), or run `lolly validate <file>`, for an on-device report that leads with whether Lolly made the file and whether it has changed since. Lolly Verify also looks beyond the credential; see [What Lolly Verify checks](/info/what-verify-checks.html).
- **Privacy.** The signing key is made for the export and never leaves your device. The claim holds only what the provenance metadata already carries. Privacy utilities that transform your own files add no credential, and *Lolly Strip Hidden Data* removes a C2PA manifest like any other metadata. The music generator signs every WAV or M4A download. The credential records that Lolly's music generator made the track and the licence the music comes under, CC BY 4.0, with its credit ([What a track records](/info/generated-music.html#what-a-track-records)).
- **Interactions.** A password-protected PDF cannot carry Content Credentials, at either tier. The credential is added last, over the finished bytes, after DPI, EXIF, colour profile, PDF/X metadata and print marks.

### Source credits

An export that places someone else's work records that source in the credential. The common case is an emoji from the chosen emoji set: the work, its creator, the licence, where the exact bytes came from and what changed all travel with the file. Text in a tool whose template is an SVG keeps the system's own emoji, so nothing is credited there. Before you download, the **Source credits** row says what the sources ask of the delivery. After the download, the row reads the delivered bytes back before it says the credits are in the file. A licence that asks you to choose, such as a recoloured CC BY-SA glyph you are about to share, gets a card with the options. The download is never blocked. [Creative rights and credits](/info/creative-rights.html) has the wording, the reviewed licences and what stays yours.

<!--i:eti-lock-->
## Password protection

Lolly makes two kinds of lock, both on your device. The export panel's **Password** card sets both.

![The Password card expanded on a PDF export, with the password field and the two lock tiers](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26format%3Dpdf%26password%3Ddemo%26options&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=.export-pdfpass&dark=1&filename=exp-pdf-password)

**A PDF open-password** has two tiers once you type a password:

- **Weak**: 40-bit RC4, for RGB `pdf` with no print marks or bleed and plain ASCII passwords. A password with other characters moves to Strong, because readers cannot open a file locked that way at this tier. Only the first 32 characters count.
- **Strong**: AES-256 (PDF 2.0). It also applies to Print PDFs and to each PDF inside a batch ZIP. A Strong-locked Print PDF keeps its CMYK, marks and output intent but drops the PDF/X-4 claim.

::: warning Weak is a deterrent, not protection
Use **Strong** for a confidential file.
:::

**A locked ZIP** covers a ZIP export, a folder download from Projects or a batch, with one password at two tiers: **Weak** (ZipCrypto, a deterrent) or **Strong** (AES-256). The password protects every member. Any PDF inside is also locked with AES-256 on its own, so the PDF stays locked after the ZIP is unpacked. The prompt appears when the download starts. A blank password means no lock.

**A typed password stays out of links at both tiers.** If a file arrives through a `?password=` link, Lolly reads the value and removes it from the address at once. A link asking for a lock its file cannot hold writes no file and says why (see [`password`](/info/url-parameters.html)).

**A password-gated share link** asks the recipient for a password before it opens. The link state is encrypted with AES-256 under a key derived from the password (PBKDF2). Only ciphertext travels, and decryption happens in the recipient's browser. The server that serves the link never sees the password or the design. Turn it on in the **Share** dialog. An encrypted link opens only in Lolly, never as an embedded image. See [URL Mode](/info/url-mode.html).

<!--i:eti-monitor-->
## On a phone

The export controls sit behind the floating **Export** button, which opens the **Export** sheet: the same formats, size, copy, download and share, sized for touch.

<!--i:eti-code-->
## Format ids for links and the CLI

These are the values for the URL `format=` parameter and the CLI `--export=` flag (see [URL parameters](/info/url-parameters.html) and [CLI](/info/cli.html)). A tool's menu shows only the formats that tool can make.

| Kind | Ids |
|---|---|
| Raster | `png` · `jpg`/`jpeg` · `webp` · `avif` · `jxl` · `jxl-lossless` · `tiff` (RGB TIFF) · `cmyk-tiff` (Print TIFF) · `bmp` · `ico` |
| Vector | `svg` · `svgz` (gzipped SVG) · `emf` · `wmf` · `eps` · `eps-cmyk` (EPS CMYK) · `dxf` (cut file) |
| Page and document | `pdf` · `pdf-cmyk` (Print PDF) · `pptx` (PowerPoint) · `docx` (Word) · `odt` (OpenDocument Text) · `idml` (InDesign) · `penpot` (Penpot design file) · `scorm` (course package, a ZIP) |
| Motion | `gif` · `apng` (Animated PNG) · `webp-anim` (Animated WebP) · `svg-anim` (Animated SVG) · `webm` · `mp4` · `lottie` (dotLottie) · `premiere-xml` (Premiere XML + media) |
| Audio | `wav` · `mp3` · `m4a` · `aac` · `opus` · `ogg` · `flac` |
| Text and data | `html` · `md` · `txt` · `json` · `csv` · `ics` · `vcf` · `srt` · `vtt` · `ttml` · `scc` · `css` · `scss` · `gpl` (GIMP palette) |
| Bundles and packages | `zip` · `rpm` and `tar.gz` (the render sealed into a Linux package) |

A few ids come from a tool's own export code: `ase` (Adobe Swatch Exchange, from Lolly Palette Lab) and `exr` and `hdr` (high-dynamic-range rasters, from Lolly Darkroom). **Convert Font** writes `ttf`, `otf` and `woff` from a font file you supply, so a bare link gives the tool nothing to render.
