# Export a file

Press **Export**, choose a format and press **Download**. Lolly makes the file on your device.

![A street map poster of Brisbane in the Beach colourway, with the export panel open beside the poster: file name, format, size and a record of the colourway](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Export in four steps

::: steps
- <!--i:eti-upload--> **Press Export** It is the left half of the **Export | Save** pill. On a phone, it is the **Export** button.
- <!--i:eti-file--> **[Pick a format](#pick-a-format)** The menu is beside the file name.
- <!--i:eti-crop--> **[Set the size](#size-and-print-units)** Use pixels for a screen and millimetres for print.
- <!--i:eti-download--> **Press Download** Then [find the file](/info/find-your-work.html#find-a-file-you-downloaded) in your downloads.
:::

Open one of these and export a copy.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Pick a format

| For | Choose |
|---|---|
| A screen, a message or a slide | **PNG** |
| A page, or anything you print | **PDF** |
| A logo that must stay sharp at any size | **SVG** |

::: figure exporting-format-chooser
Formats for each kind of use.
:::

::: details Every format and what it is for
- **PNG**, **JPG**: a picture for any app. JPG files are smaller, and PNG has no quality loss
- **WebP**, **AVIF**: a smaller picture for a website
- **SVG**: a logo or drawing at any size. An effect that SVG cannot draw goes in as a picture
- **EMF**: a drawing for PowerPoint, Word or Google Drawings, with text you can edit
- **EPS**, **EPS (CMYK)**: a drawing for Illustrator or a print shop
- **DXF**: cut lines for a laser cutter, vinyl plotter or CNC machine
- **PDF**: a page that prints at its true size
- **Print PDF**, **Print TIFF**: CMYK files for a press
- **PowerPoint**, **Word**, **OpenDocument**: slides and documents that people can edit
- **Penpot**, **InDesign IDML (static subset)**: a layout to open in Penpot or InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animated WebP**: a moving picture with no sound
- **Animated SVG**: a moving drawing that loops at any size (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: a Lolly Design timeline for Lottie tools or Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: sound with no picture
- **SRT**, **VTT**: captions for a video player
- **TTML**, **SCC**: [captions for broadcast](#broadcast-captions)
- **HTML**: an email, an email signature, a web page or an animation that plays in a browser
- **MD**, **TXT**: plain text
- **ICS**, **VCF**: a calendar event or a contact card
- **CSV**, **JSON**: data to use again
- **SCORM (LMS)**: [a training course](#scorm-course-packages)
- **ICO**: a favicon or app icon in several sizes
- **ZIP**: several files together, such as an [email with its pictures](/info/create/email.html)

[Every format Lolly can open and make](/info/formats.html) has a card for each one.
:::

::: details Text in another language
When a font in your design system has the letters, SVG and PDF draw them as outlines. When no font has them, Lolly uses a [fallback font](/info/fallback-fonts.html), and the export panel shows which one.

Text that no font covers becomes a picture in a PDF, EPS or WMF, and people cannot select or search those words. In an SVG the words stay as live text. The export panel lists the scripts. Add a font with those letters to keep the words as vector text.
:::

::: details A tool inside a design
An image box in Lolly Design can show another tool, such as a chart. The chart stays a vector in SVG and PDF and becomes pixels in PNG, JPG and WebP. HTML, Markdown and TXT files leave out the embedded tool.
:::

### Transparency

Tick **Transparent background** in the export panel. PNG, WebP, AVIF, SVG, APNG and Animated WebP keep the transparency, and GIF keeps a hard edge. JPG and PDF always have a background.

<!--i:eti-crop-->
## Size and print units

Set the width, the height and the unit. In `mm`, `cm`, `in`, `pt` or `pc` you also set the **DPI**, which starts at 300. This is an A4 page:

![The dimensions row set to 210 by 297 mm, with the DPI field revealed because the unit is physical](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

For a picture with more detail, use a larger width and height or a higher DPI.

::: details What each format does with a print size
- **PDF:** a page of exactly that size.
- **PNG, JPG, WebP and TIFF:** the pixels for that size at the DPI you set, with the resolution recorded in the file.
- **SVG:** the print unit, with a pixel viewBox.

A tool with no size fields exports at its own pixel size.
:::

<!--i:eti-stamp-->
## Print

Ask the printer which file they accept. Choose **PDF** for an RGB workflow or **Print PDF** when the shop requests CMYK. Confirm the physical size, output profile and whether they want marks. **Marks & bleed** lets you set bleed in millimetres and add crop marks and a colour bar.

::: details Check a file before sending
- **Page size.** Check the final cut size in the TrimBox. For a 210 mm square with 3 mm bleed on every side, the BleedBox should measure 216 mm square. Check that the picture continues past the cut line.
- **Pictures.** Divide the image width in pixels by its placed width in inches. A 1200 px photo printed 4 inches wide has 300 pixels per inch. Increasing the export DPI cannot restore missing detail.
- **Text and ink.** Ask whether the printer needs live type with embedded fonts. Searchable text can accompany visible outlines. Check the small black type on each separation and ask whether it should overprint.
- **PDF/X.** The output intent identifies the intended printing condition. Check the actual colour spaces and profile, then run the printer's preflight preset. A PDF/X label alone cannot certify the file.

See the [Penpot board test](/info/compare-penpot.html#what-we-tested) and the [PDF Association's requirements](https://pdfa.org/technical-side-and-requirements-of-pdfx/).
:::

::: details Press profiles, black ink and marks
**Profile** sets the press standard. The default is **Coated FOGRA39**, and FOGRA51, SWOP and GRACoL are in the same menu. A design system colour with its own ink values keeps those values. Other colours are converted through Lolly's FOGRA39 profile, or through your own profile when you choose its **Embed** row. FOGRA51, SWOP and GRACoL use a standard conversion.

Lolly targets the black plate alone for neutral greys in the managed conversion. Check the result for locked colours, outlined text and pictures. Black overprint leaves the colour underneath in place. Confirm the setting with your printer.

**Print TIFF** is CMYK pixels for a print shop that asks for a TIFF. Print TIFF and **EPS (CMYK)** use the same press profile.

**Stamp details** prints the date, the tool and your name in the margin. A name in letters the margin font does not have, such as Arabic or Chinese, is drawn as a picture.
:::

::: details Multi-page PDFs and notes handouts
Booklet and similar tools make a PDF with a cover, as many pages as the content needs and a back page, in A4, US Letter or A5. These files are RGB and have no crop or bleed marks. In Lolly Design, tick **Notes handout** for a portrait page for each slide with its speaker notes.
:::

::: details Spot inks as process
A design system can give a colour a spot ink, such as a Pantone or HLC colour. The **Print PDF** prints that colour on a plate of its own. In Lolly Demo, every colour has a spot ink except Sugar, Daylight and Void.

For a four-colour file, tick **Print spot inks as process** in the **Profile** card. Each spot ink then prints with cyan, magenta, yellow and black, using the CMYK values from the design system. A colour with no CMYK values is converted through the press profile. The box is off by default. It appears for **Print PDF** only, and only when the design system has a spot ink.

A finish, such as foil, emboss, spot varnish or die cut, keeps its own plate with the box ticked.

**Print TIFF** and **EPS (CMYK)** have no spot plates, so every ink prints in process. A finish prints in those files as a black shape, and the **Before you export** card reports an error.

In a link, use `_spots=process`. On the command line, use `--spots=process`. [More on _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details A finish from the artwork
The **Finish** card adds a plate for foil, spot UV, emboss, deboss or soft touch to the **Print PDF**. Choose the finish, then the whole artwork, its light areas, its dark areas or one colour. **Threshold** sets the lightness where the plate starts, from 0 (black) to 100 (white). For one colour, a higher threshold includes more similar colours.

The artwork prints unchanged and the plate overprints. A printer who cannot use the plate sees solid black in its place. The plate runs into the bleed, and leaves out see-through parts of the artwork. When no part of the artwork matches, the file has no finish plate.

The card starts at **None**. A design system can also mark a colour as a finish, and one file can have both. The Finish Preview tool shows a finish on a picture before you order the print.

In a link, use `_finish=foil:dark:50`. [Print-ready output](/info/url-export.html#print-ready-output) has every option.
:::

::: details Checks before and after you export
**Before you export** is a card at the foot of the panel. It shows the size and bleed, the ink coverage, the number of plates and the number of pages. It never blocks an export. Lolly Design always shows the card, with [checks of its own](/info/design.html#before-you-export). For the print checks, turn on **Print preflight** in **Settings → Additional options**. Print preflight is off by default, and a Lolly Work deployment can turn it on for its members.

**After you export**, Lolly reads the finished file and compares it with your choices: format, size, length, transparency, CMYK, HDR, Content Credentials and password. The panel lists each difference. The command line writes the full list with [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [counts the plates and checks a print job](/info/cli-automation.html#preflight-an-export-lolly-preflight) in a terminal.
:::

::: details PDF accessibility checks from the command line
For a PDF, `--export-report` also lists 32 accessibility checks. The result is passed, failed, not applicable or needs a person. Six checks always need a person: reading order, colour contrast, flashing, scripts, time limits and repeated links.

The list does not show that a PDF meets PDF/UA or that people can use it with assistive technology. Test the file with a screen reader. A file that needs a password is listed as unchecked. To check a PDF you received, drop the file into [Lolly Verify](/#/verify).
:::

::: details Cost from a rate card
A cost card can work out the price of a print job from a **rate card**, a JSON price list from your printer. The app has no button to load one. It comes from a deployment's catalogue, or from an optional extension that a self-hoster turns on. With no rate card, no price is shown. On the command line, use `--rate-card=<file.json>`.

Each line is your printer's rate multiplied by a count from Lolly, such as `4 plate × €35.00`. The total shows who issued the rates and their date.

- When a line has no price, there is **no total**.
- When a count is a maximum, the subtotal reads **up to**.
- After the rates expire, you see counts only until you press **Use these rates anyway**.
- When you open a **link**, prices stay hidden until you ask for them on that device.

The card is not part of the file, and only your printer can give a quote.
:::

<!--i:eti-pen-->
## Files that stay editable elsewhere

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda and other tools export PowerPoint, with one slide for each page. A colleague can edit the text and shapes and take out the pictures.

![The export panel with PowerPoint chosen: one slide per page, text and shapes kept editable](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details What stays editable in PowerPoint
- **Text** becomes text boxes with the same font, size, colour, weight and alignment.
- **Logos and icons** are SVG pictures. In PowerPoint, choose **Convert to Shape** to edit one.
- **Pictures** stay separate at full resolution. A cropped picture keeps the hidden part. A filter or blend becomes part of the picture.
- **Backgrounds, borders and rules** become shapes. Circles, ellipses and pills from Lolly Design stay shapes.

The layout is approximate. A complex filter or mask becomes a picture. All slides take the size of the first page.

To bring a deck into Lolly, see [Rebrand a deck](/info/rebrand.html) or [Import a design](/info/design-import.html).
:::

::: details Penpot
Most tools that export SVG also export a **Penpot** file (`.penpot`). In Penpot, choose a project and **Import**. If you connect Penpot to Lolly, **Send to Penpot** imports the file for you.

- Text, shapes, paths, gradients and images stay editable.
- A colour or font from your design system is a linked token. Change the token and every shape that uses the token changes.
- The whole design is a component in the Assets panel.
- A complex illustration or live canvas becomes a picture.

Each frame from Lolly Design becomes a board. The colours, typographies and tokens of the design system go in too. To bring a changed token back, import the file in [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument and InDesign
**Lolly Doc Studio** exports **Word** (DOCX) and **OpenDocument** (ODT) with paragraphs and headings you can edit. The Word file uses the design system's fonts and text colour and the page size you choose.

**Lolly Design** exports **InDesign IDML (static subset)**: text, rectangles, ovals and PNG or JPEG images, with one spread for each artboard. In InDesign, check the image links, the fonts and the text wrapping. Effects, animation, composed stories and unsupported shapes stop the export, and a report lists them. For finished artwork, send a PDF.
:::

::: details Timelines: dotLottie and Premiere
From a Lolly Design timeline, **dotLottie** makes an animation you can edit in Lottie tools. [Lottie animations](/info/sequence-editor.html#lottie-animations) lists what the file keeps. **Premiere XML + media** packs the clips and their original media for Premiere. See [Premiere XML exchange](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (course packages)
Turn on **Training and courses** in **Settings → Additional options**. Then choose **Export course** in a tool, or for a folder or selection in Projects. In Lolly Design, choose **SCORM (LMS)** and press **Download**.

1. Check the content and the order.
2. Choose still pages, video, audio or a download for each source, and add lesson text and descriptions.
3. Preview the course.
4. Choose Website, SCORM 1.2, SCORM 2004 4th Edition or an experimental xAPI target, and download the ZIP.

Learners must acknowledge each required lesson and choose Finish. The package needs no Lolly account. Put a Website ZIP on a web host, or import an LMS ZIP unchanged, and test it there before you share the course. [Build a course](/info/training-creators.html) has the full guide.
:::

### DXF (cut files)

Laser cutters, vinyl plotters and CNC machines read DXF. A Street Map design is all strokes, so every road becomes a cut path.

::: showcase
![A Street Map render of Paris in ink on cream - pure line art, so every stroke survives the trip to a cutter](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris as seven cut paths.
:::

::: details What a DXF file leaves out
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map and Wordmark export DXF in the AutoCAD R12 format, with outlines in millimetres. Text becomes outlines. Each colour becomes the nearest AutoCAD Color Index colour, which often sets the cutter's operation.

A photo or a filtered area has no cut path, so the export leaves the area out and warns you. Use SVG or PDF to keep pictures. Text that no font covers, including a [fallback font](/info/fallback-fonts.html), stops the export with a message that quotes the text.
:::

<!--i:eti-film-->
## Motion and sound

### Video

Choose **MP4** or **WebM**, then set the **Duration**. **Start after** waits a moment before recording, so that fonts and animations settle.

![The timing settings for an animated export: Start after, Duration, Motion blur with its Shutter angle, and Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

For a deck, open the Present menu in Lolly Design and choose **Export slides as video**.

::: details Quality, codecs, captions and music
- **Quality** has Smaller file, Balanced and Best quality. **Advanced** has **Codec**, **Frame rate**, **Rate mode** and **Encoder**.
- **Motion blur** (Off, Draft quality, Standard or High) blurs fast movement and makes the export slower. **Shutter angle** sets how much.
- **Record live** records the preview on your screen in real time, where the browser supports this.
- **Captions** adds an **Embedded track**, or a **Sidecar .vtt + .srt** beside the video.
- **Audio track** adds music that loops or stops with the clip, with fades and a level. **Duck to** lowers the music while the clip has sound.
- **Slides** each play for their own time, or for the **Duration** when they have none. The slide transition plays as a dissolve.

When a browser cannot make MP4 or WebM, a link that asks for one gives you the other. When a long recording loses frames or length, the export panel shows the change. In a link, use `vq`, `codec`, `fps`, `seconds` and `wait` ([URL parameters](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details An animation that plays in a browser
**HTML** from a timed Lolly Design document, or from Snippet, is one file with play, seek and sound controls. Fonts, images and sound are inside, and the file plays offline. A film with scenes also has a menu. A sequence with a video, Lottie or 3D clip cannot export as HTML yet, so export a video.
:::

::: details Stills from a timed composition
A still from a [Sequence](/info/sequence-editor.html) timeline is the frame at the playhead. Move the playhead to the moment you want, then export.

For several stills, set **Frames** beside the size, up to 64. Lolly divides the sequence into equal parts and takes the middle of each one.

::: figure exporting-contact-sheet
Four frames from one sequence.
:::

PNG, JPG, WebP and SVG come in a ZIP: `<name>-01.png`, `-02.png` and so on. PDF has one page for each still. In a link, use [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Broadcast captions
Captions also exports **TTML** and **SCC**, with the same words and times as the SRT and VTT files.

- **TTML** is the IMSC1.1 Text Profile with one region at the bottom centre. It has no colour, font or position for each caption.
- **SCC** has CEA-608 pop-on captions on channel 1, at 29.97 frames per second with drop-frame timecode. Each caption wraps at 32 columns and has at most 15 rows. A character outside the CEA-608 sets stops the export, and the message shows the character. A caption that cannot load in time starts a few frames late.

Lolly does not write roll-up or paint-on captions. SCC has not been checked in a broadcast tool or on a hardware decoder, so test a file in your own system first.
:::

### Animated images

Choose **GIF** for chat and email. It plays everywhere, but has few colours. **APNG** and **Animated WebP** have full colour and transparency. None of them has sound.

### Audio

Lolly Audiogram records your voice, or takes a clip you add, and saves **MP3**, **WAV**, **M4A** or **Opus**. Trimming an uncompressed WAV with the volume unchanged and no fades keeps the original samples.

<!--i:eti-copy-->
## Many files at once

| You have | Use |
|---|---|
| A table with a row for each file | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) makes a ZIP of finished files |
| Saved work in Projects | **Render selection** or **Render folder** |
| One change for several designs | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) opens them side by side |

::: details Tools with several pages
Booklet, Print Sheet, Lolly Doc Studio and Lolly Markdown Slides export PNG, JPG, WebP and SVG as one file for each page, in a ZIP. Print Sheet keeps the full sheet and its cut marks at the DPI you set. Battlecards, in the open-source `community` folder, turns each row of a table into a page of one PDF.
:::

<!--i:eti-palette-->
## Colour and HDR

Screen files use sRGB and print files use CMYK. The **HDR** card makes your brand colours and white text brighter on an HDR screen, and dark areas stay dark. The card is off by default.

::: details HDR (bright colours)
The card appears for PNG, JPG, AVIF, TIFF, MP4 and WebM. It has four sliders: **White** (the brightest point, 400 to 2000 nits), **Reach** (how far into the tones the glow goes), **Dark lift** (`0` keeps darks dark) and **Focus** (colour richness).

You see the glow in Preview, Quick Look and Safari on Apple devices, or in Chrome on an HDR monitor. On an SDR screen the file looks normal.

::: warning Many platforms remove HDR
A platform that saves a new copy of your upload can leave the picture dark or washed out. Use HDR where you control the screen or the site.
:::

In a link, use `hdr=1`, or `hdr=1600-60-0-50` for White, Reach, Dark lift and Focus. On the [command line](/info/cli.html), `--hdr=1` works for PNG and JPG. To keep HDR originals while you edit, see [Wide colour and HDR editing](/info/hdr-editing.html). [More on hdr](/info/url-parameters.html#more-on-hdr) lists what each file contains.
:::

::: details Colour profiles
- **PNG and JPG:** sRGB, with an embedded profile.
- **TIFF:** uncompressed sRGB.
- **Print PDF:** CMYK, with the press standard in its output intent.
- **Print TIFF:** CMYK pixels, with the press standard in the metadata and no embedded profile.
- **SVG:** sRGB.
- **EMF and EPS:** device RGB. **EPS (CMYK)** is device CMYK.
- **DXF:** the AutoCAD Color Index.

Both TIFF formats need a computer, because a phone browser cannot show one.

SVG, EPS and DXF turn text into outlines. EMF keeps text that Office and Google Slides can edit, unless you tick **Outline fonts**. In a vector PDF, outlined text can still be searched and copied. In a link, use [`_text`](/info/url-parameters.html#the-file) to choose. [Colour in the engine](/info/colour-engine.html) explains how Lolly works with colour.
:::

::: details PDF/X-4 and your own press profile
For a Print PDF that conforms to PDF/X-4, load a CMYK profile of your own and choose its **Embed** row in the **Profile** card. The built-in FOGRA39 profile converts colours but is not embedded, because it is a newer version than PDF/X-4 accepts. RGB artwork that could not be converted, **Stamp details** or a **Strong** password also prevents the PDF/X-4 claim. [When a Print PDF claims PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) has the details.
:::

<!--i:eti-badge-check-->
## What is recorded in the file

Lolly adds records of how the file was made. Open **Content claims** in the export panel to see them and untick the ones you do not want.

::: figure exporting-what-travels
Each record, its default and its link parameter.
:::

::: details Choose a licence for your work
**Licence** starts at *None (all rights reserved)*. You can choose CC0 1.0, the Public Domain Mark 1.0 or a Creative Commons 4.0 licence (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND or BY-NC-ND). The name and a link to the licence go into the file's metadata and its Content Credential. Lolly does not check or enforce the terms. The choice is saved with the document. In a link, use `licence=`. The Claim tool has a licence field of its own.
:::

::: details Provenance & watermark
**Metadata.** Where the format has the fields, the file has the software, the source, the tool's name and your credit line. Nothing is uploaded.

**DRAFT stamp.** An experimental tool prints a visible stamp. Untick **Include DRAFT stamp** to leave the stamp out.

**Lolly Imprint.** This invisible watermark is on by default in PNG, JPG, JPEG XL, WebP, AVIF, TIFF and BMP, and in the pictures Lolly draws into a PDF or PowerPoint file. It is never added to a picture of yours. It survives recompression, so [Lolly Verify](/#/verify) can still recognise a copy. It is a hint and does not prove where a picture came from. It has no personal data. Untick **Lolly Imprint**, or use `imprint=0`. Some tools start with the box unticked; tick the box, or use `imprint=1`, to add the mark. Its survival in a re-encoded AVIF has not been measured. [How the Imprint works](/info/what-verify-checks.html#the-lolly-imprint)

**Durable credential.** This second watermark uses the TrustMark format, which other tools can read. It is off by default, because it downloads a model once and makes each export slower. It works for PNG, JPG, WebP, AVIF and TIFF in the web app. Use `durable=1` in a link.
:::

::: details The design-system record
The file records the design system, its published version and the [colourway](/info/colourways.html), such as *Records: Acme · Colourway: Beach*. The **Design system** card in **Content claims** shows the exact words before you export, and Lolly Design lists them under *Embedded in exports*. Untick the card to leave the record out. A design system's name can be a client's name, so read the words first.

The description has the colourway too: *"Made with https://lolly.tools : Chart (Beach colourway)"*. The light or dark choice is not recorded.

[Lolly Verify](/#/verify) shows the record as **Design system**. *Recreate with these settings* opens the tool again with the same version and colourway. If this device does not have that design system, the tool opens with your active one.

These runs leave the record out: Lolly Batch, a folder exported from Projects and a 3D collection, and in the terminal app a CSV batch, a Projects export and the render-everything view. Export one file from the tool to record the design system.

In a link, use `_madewith=0` to leave the record out. On the command line, use `--no-madewith`. For the MCP server, use `madeWith: false`.
:::

::: details Brand skills, brand pages and partner companies in the record
**Brand skills.** When an agent lists the [brand skills](/info/brand-skills.html) it followed, the record has each one with its revision, such as *Guided by: acme-brand 1.0*. Lolly does not test the piece against a skill. The list comes only from the `brandSkills` argument of the [MCP server](/info/mcp.html), so a piece made in the app has none. The text of an internal skill is never recorded. A PDF or JPEG from the MCP server keeps the list only in its Content Credential, so pass `c2pa` for those files.

**Brand page.** The publisher of a design system can add the address of its [brand page](/info/brand-page.html#lead-back-from-your-files) to the record. The setting is off by default, and a copied or imported design system arrives with the setting off. A managed design system keeps the address its manager set.

**Partner company.** A piece from a Lolly Work partner programme records the company, the programme and the revision of the company's details, such as *Partner: Northwind IT (Resellers, EMEA)*, and the revision of its partner kit. It records no person, contact details, address or currency. See [The partner record in files](/info/manage/partner-programmes.html#the-partner-record-in-files).

Untick the **Design system** card to leave all of these out.
:::

::: details Where each format keeps the design-system record
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` and `brandPage` in the `tools.lolly.export` assertion.
- **PNG, JPEG, WebP and JXL:** the same values as `lolly:` properties in the XMP packet, in the namespace `https://lolly.tools/ns/export/1.0/`.
- **SVG:** the same `lolly:` properties in the `<metadata>` block.
- **PDF:** keywords, such as *Design system: Acme* and *Colourway: Beach*.

HTML, Markdown and CSS keep the record only in their Content Credential. CSV, JSON, calendar files, EPS, EMF, DXF and BMP cannot keep a record, so the card does not appear. A PNG that the command line draws without a browser keeps the record only in its credential.
:::

::: details Content Credentials (C2PA)
A Content Credential is a signed [C2PA](https://c2pa.org) record of what made the file and when. A later change to the file shows as a broken record. The **C2PA** card is ticked for nearly every tool. Untick the card, or use `c2pa=off` in a link, to leave the credential out. An SVG then also loses the credential of any artwork inside. Lolly signs on your device, and the key never leaves the device.

**Formats.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus and FLAC, and each of these inside a ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, the Office formats and the other text and data formats cannot have one. Only Lolly Verify can read the credential in WebM, OGG and Opus files. Other readers need an SVGZ decompressed first.

**What a credential records**

- The tool, the app and the time, and which renderer drew a Lolly Design page.
- The [design system and colourway](#the-design-system-record).
- Your settings. Menu choices, numbers, switches and colours are recorded as they are. Titles, names, notes, links and dates that you type are recorded only as fingerprints, so nobody can read the words in the file.
- Your name and email as the author, only when **Use my details to create** is on in **Settings → Preferences → Your details**.
- Pictures on the page that have a credential of their own, and any AI source recorded in them. For Darkroom, Filter and Lolly Asset Export, the picture is recorded as the original.
- [Credited works](#source-credits), such as emoji, and [saved tunes](/info/generated-music.html#what-a-track-records) in a video or audio export. The maker of a tune is recorded only when **Use my details to create** is on.
- For a clip cut from [a recording](/info/batch.html#start-from-a-recording): the file name and fingerprint of the recording, and the start and end of the cut. The words, the speakers and the folder are left out.
- [An approval](/info/work-approvals.html#review-an-exported-file) from Lolly Work, when one was recorded: its id, the date and the fingerprint of the reviewed file. It has no names, emails or comments.
- For a file made from an [intent](/info/visual-intent.html#what-goes-in-the-file): the purpose, tool and language. The prompt is a fingerprint, unless the person or agent who runs the render asks to record the words.

**What other people see.** Adobe apps, `c2patool` and contentcredentials.org/verify can read the credential. They show the signer as *unverified*, because the key was made on your device. To sign with a [verified identity](/info/content-credentials-identity.html), enrol in **Settings → Preferences → Content Credentials**.

To check a file, drop the file on [Lolly Verify](/#/verify) or run `lolly validate <file>`. A PDF with a password cannot have a credential. Utilities that change a file of your own add no credential.
:::

::: details Source credits
When a design uses someone else's work, such as an emoji set, the credential records the work, its creator, the licence and what changed. The **Source credits** row in **Content claims** shows what each source asks for before you download. After the download, Lolly reads the file to confirm the credits. When a licence gives you a choice, a card shows the options. Lolly never blocks the download. In a tool drawn as one SVG, emoji come from your device and have no credit. [Creative rights and credits](/info/creative-rights.html) lists the licences.
:::

<!--i:eti-lock-->
## Password protection

For a PDF or a ZIP, open **Password** in **Content claims** and type a password. For a confidential file, choose **Strong: Encrypted AES-256**. **Weak: Simple Password** stops only casual opening.

::: details What each lock covers
- **Weak PDF:** 40-bit RC4, for an RGB PDF with no print marks or bleed. The password must be plain ASCII, and only the first 32 characters count.
- **Strong PDF:** AES-256 (PDF 2.0), for any PDF, including Print PDFs and PDFs in a batch ZIP. A Print PDF keeps its CMYK, marks and output intent, but cannot claim PDF/X-4.
- **ZIP:** a ZIP export, a folder from Projects or a batch. The password locks every file inside, with ZipCrypto (Weak) or AES-256 (Strong). A PDF inside is also locked with AES-256.

A blank password means no lock. Lolly never writes a typed password into a link. A link with `?password=` works once, and Lolly removes the password from the address ([more on password](/info/url-parameters.html#more-on-password)).

To put a password on a share link, see [Share a link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copy, share or send

- <!--i:photos--> **Copy** puts the file on your clipboard. Where a browser cannot copy images, Lolly downloads the file.
- <!--i:folder--> **Keep editable** saves the design to Projects, so you can change it later.
- <!--i:link--> **Share** makes [a link or a .lolly file](/info/using.html#sharing-your-work).
- <!--i:upload--> **Send to** puts the file in a service you connected, such as Google Drive.
- <!--i:layers--> **More ways to save and reuse** has **Save to Projects folder…**, **Save output to Assets** and **Make many versions**.

::: details Share links from Google Drive, Nextcloud, S3, Dropbox and OneDrive
After you send a file, **Create a share link** makes a link in that service with no second upload. **Share through your cloud**, in the Share dialog, sends a `.lolly` file and makes its link together. The panel shows who can open the link and when the link expires.

To stop sharing, open **Links you've shared** in the Share dialog. A Nextcloud link can have a password and an expiry date. An S3 link lasts 1 to 7 days, and you cannot stop one early. Lolly keeps no copy of the file or your sign-in on a server. [Privacy](/info/privacy.html#every-network-request-the-app-can-make) lists what each service receives.
:::

::: details Approvals and delivery with Lolly Work (optional)
An [organisation that uses Lolly Work](/info/organisation.html) can choose the formats and settings its members see. Where a file needs approval, **Request approval** replaces **Download**.

Lolly Work can also deliver a file to S3, WebDAV and HTTP destinations, with approval steps, receipts and an audit record. That delivery sends the file to the organisation's service. An ordinary download stays on your device. Operators can read the [delivery guide](/info/work-delivery.html) and [CLI batch and automation](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Format ids for links and the CLI
In a link, use `format=png`. On the [command line](/info/cli.html), use `--export=png`. [Links that do something on open](/info/url-export.html#every-format-value) lists every value. The command line also accepts `svgz`, `wmf`, `bmp`, `aac`, `ogg` and `flac`, and the package formats `rpm` and `tar.gz` put the file in a Linux package.
:::
