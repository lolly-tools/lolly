# Utilities

Compress a PDF, convert a photo, remove hidden data or clean a recording. Utilities run on your device, and the file you bring is not uploaded.

![The Utilities tab: a featured strip with Lolly Verify and Jump, then cards for Lolly Compare, Lolly Convert, Prepare for sharing, Lolly Verify, Unpack, Read and extract, Lolly Rebrand, Lolly Colour Lab and Spreadsheet](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%2C.brand-tips%7Bdisplay%3Anone!important%7D&tolerance=0.03&waitSelector=.utilities-view%5Bdata-shots-settled%5D&format=svg&walker=1&dark=1&filename=aud-utilities)

<!--i:eti-search-->
## Find the right utility

::: cards
- <!--i:eti-refresh--> **[Convert a file](/#/convert)** Photos, fonts, video, documents and spreadsheets.
- <!--i:eti-file--> **[Work on a PDF](/t/pages)** Compress, merge, split, reorder or sign.
- <!--i:eti-eye-off--> **[Remove hidden data](/#/verify)** Location, device, author and edit history.
- <!--i:eti-pen--> **[Black out names](/t/redact)** In a picture, an SVG or a PDF.
- <!--i:eti-shield-check--> **[Prepare for sharing](/#/prepare)** Replace private details in text and data files.
- <!--i:eti-scissors--> **[Trim a clip](/t/trim)** Cut, turn or shrink audio and video.
- <!--i:eti-mic--> **[Clean a recording](/t/clean)** Remove noise and hum, and set the loudness.
- <!--i:eti-speak--> **[Turn a script into speech](/#/script)** With a voice model on your device.
- <!--i:eti-package--> **[Unpack a design file](/#/unpack)** Take out words, logos, pictures and colours.
- <!--i:eti-eye--> **[Compare two versions](/#/compare)** Text, tables, documents and pictures.
- <!--i:eti-palette--> **[Check a colour](/#/lab)** Contrast, notations and which screens show the full colour.
- <!--i:eti-table--> **[Open a spreadsheet](/#/data)** Excel, CSV, TSV and JSON.
:::

<!--i:eti-refresh-->
## Convert

[Open Convert](/#/convert), drop a file and choose an **Output format**. You can drop up to 20 images together. Each file can be up to 128 MB.

| You bring | You can get |
|---|---|
| A photo or picture | JPEG, PNG, WebP, AVIF, JPEG XL, TIFF, BMP, ICO or a one-page PDF |
| SVG | Any of those, SVGZ, or a copy cropped to the artwork |
| PDF | Markdown, a PDF or PNG for each page, a smaller copy or a copy without metadata |
| PowerPoint or Word | Markdown |
| Plain text or Markdown | HTML, RTF, Word or OpenDocument |
| MP4, MOV, MKV or WebM | Another of these, or the audio track, without re-encoding |
| Excel, CSV, TSV or JSON | Any of the other three |
| A font (TrueType, OpenType or WOFF) | WOFF or its original format, with all or some of the characters |

**Recent file operations** keeps the finished copies, even after a reload. Your originals are not kept.

::: details Image size, quality and photo details
**Longest edge (px)** resizes the copy, and **Target file size (KB)** lowers the quality until the copy is small enough.

**Keep photo details** copies the author, copyright and capture date into a PNG, JPEG or WebP. **Keep location** adds the GPS position and is off until you turn it on. Camera details and Content Credentials are not copied.

A JPEG can become a JPEG XL that keeps the original JPEG, and Convert can take that JPEG out again. An animated image is refused, because the copy would lose the animation. When a browser cannot write a format, Convert shows a message and makes no file.
:::

::: details Fonts, SVG and text files
- **Fonts.** **Glyphs** keeps every character, Basic Latin, Western European or only the characters you type. This works on TrueType outlines only. A font whose own flags restrict embedding or subsetting, or give no permission, is refused. Those flags are not the licence, so check the licence too. WOFF2 fonts cannot be converted.
- **SVG.** The cropped copy changes only the `viewBox`. An SVG with text, `<use>` references, filters or markers is refused. A picture inside an SVG stays a picture. There is no EPS or DXF output here.
- **Text.** The file chooser does not list `.txt` and `.md`. Drop the file onto the page instead.
- **Content Credentials** stay valid in a font or SVGZ swap. They no longer match a cropped SVG.
:::

::: details Spreadsheet and data choices
**How to read this file** has four choices:

- **Worksheets:** one sheet, or **All worksheets** as a ZIP with one file for each sheet.
- **Formulas:** the results saved in the workbook, or the formula text. Nothing is recalculated. Number formats are not applied, so a date arrives as a serial number.
- **Delimiter and encoding:** automatic, or your choice. An encoding that does not match the text is refused.
- **First row:** headings, data, or data under added `Column 1`, `Column 2` headings.

A sheet that is too large to read completely is refused. The [command line](/info/cli-files.html#prepare-and-convert-without-a-tool) has the same choices. Its `--sheet` flag takes a name or a position, and counts from 0.
:::

<!--i:eti-file-->
## PDF pages

[Open Pages](/t/pages), add PDFs, photos or scans and choose an **Action**.

| Action | Result |
|---|---|
| **Reorder / combine**, **Merge as selected** | One PDF from several PDFs and pictures, in the order you drag |
| **Rotate**, **Extract**, **Delete** | The pages you choose, for example `1-3,7,10-` |
| **Split** | One PDF for each page range |
| **[Compress](/t/pages?operation=compress)** | Smaller pictures: **Light**, **Balanced** or **Strong**. Text and drawings do not change. |
| **[Sign](/t/pages?operation=sign)** | Your signature on a page, with initials and the date if you want them |

::: warning A new PDF drops bookmarks, form fields and signatures
Rotating one PDF keeps its bookmarks and form fields. Reorder, extract, delete, merge and split make a new PDF without them, and links to other pages stop working. Read **What changes** before you download.

A digital signature already in the file no longer verifies after any change, including Compress and Sign. Your original file is not changed.
:::

::: details Photos and scans as PDF pages
**Match each image** makes the page the size of the picture. **A4** and **US Letter** fit the picture inside the page, with a margin in millimetres.

A JPEG is not re-encoded, and its location and camera details are left out. An 8-bit PNG keeps its exact pixels. A 16-bit PNG becomes 8-bit, and PNG colour profiles are not kept. An animated PNG becomes a still picture. WebP and HEIC are converted to PNG first.
:::

::: details Signatures, passwords and comments
Sign makes a visible signature. It is not a regulated e-signature and does not check who you are.

A Content Credential is on by default. It records your name only when **Use my details** is on. A password lock is available too, but not together with the credential.

Comments stay with their pages. Pages refuses encrypted PDFs and XFA forms.
:::

<!--i:eti-shield-check-->
## Share a file safely

### Hidden data and Redact

To black out words or faces, open the file in [Redact](/t/redact) and draw bars over them. Redact rebuilds the file and checks the result before the download.

Drop a file on [Verify](/#/verify) to see the location, device, author, edit history and tags inside. **Cleaned copy** saves a JPEG, PNG, SVG, PDF, M4A, WAV, MP3, FLAC or Opus file without them.

::: details Two ways to redact a PDF
**As a picture**, the default. Each page becomes a picture with the bars in the pixels, and nothing under the bars is left. Nobody can select or search the text, and the file is usually larger. Use this when you are unsure.

**Keep text** removes what is under each bar and keeps the other text and drawings. It also removes the document's metadata and attachments. Lolly reads the new file again and looks under every bar. If anything is left or cannot be checked, nothing is saved. The outline of a drawing that is only partly under a bar stays in the file. Pages with pictures inside their content, or with text next to a bar in a font Lolly cannot measure, are refused.
:::

::: details What a cleaned copy removes from audio
The sound is copied, not re-encoded, and Lolly reads the copy again before the download.

- **M4A:** tags, Content Credentials, XMP, handler names and creation times.
- **WAV:** INFO tags and the bext, iXML, XMP, ID3 and Content Credentials chunks.
- **MP3:** ID3, APE and Lyrics3 tags and Content Credentials. The encoder header stays, because players read the track length there.
- **FLAC:** tags, pictures, cue sheets and Content Credentials.
- **Opus:** the tags and the encoder name.

Lolly refuses RF64 WAV, Ogg Vorbis, Opus files with tags over several pages, and fragmented MP4 files with tags between the fragments.
:::

::: details Credits and accessibility
A cleaned copy has no credits. When the file listed its sources, Verify offers the credit as text, and the clean file with a separate `CREDITS.txt`.

For a PDF, Verify also lists **Accessibility checks** as passed, failed, not applicable or needing a person. [A person still has to check the file](/info/exporting.html#pdf-accessibility-checks-from-the-command-line).
:::

### Prepare for sharing

[Prepare for sharing](/#/prepare) looks for credentials, emails, phone, card and account numbers, dates, addresses and possible names in text, JSON, YAML, HAR and ZIP files. Choose what to replace, check the copy beside the original, then copy, download, send or save the copy.

::: warning Suggestions can be wrong or miss things
Read each copy beside its original before you share the copy.
:::

::: details Hidden data, Redact and DOCX properties
For a PDF, JPEG, PNG or SVG, tick **Also remove hidden metadata from the copy**. This can invalidate signatures and discard colour profiles or JPEG HDR gain maps.

From a DOCX, Lolly can remove selected core and custom properties, statistics, Company, Manager, Template, hyperlink base and the application name and version. A digital signature, a bound control or a field that depends on a property prevents this. Files with charts, pictures or embedded objects keep the application name and version. Other Office content is only listed.
:::

::: details Limits, and what is kept
A job takes 100 files, 32 MiB each and 64 MiB in total. Text is read up to 1 MiB for each file or value. A ZIP is read up to 300 members, three archives deep and 64 MiB expanded. A value reused through a YAML alias is checked where it is defined. Files that could not be read are listed as uninspected. File names and archive comments are not inspected, and the new ZIP has no archive comments.

Originals and replacements stay in memory until you clear or leave the page. A saved recipe has your categories and field names, without any text. A report has counts and hashes, without file names or private values. **Add to library** saves the result only, and that copy is included in backup and sync.
:::

::: details In the terminal
```sh
lolly prepare request.har --review-file=private-review.json
lolly prepare request.har --choices=private-review.json --output=prepared.har
lolly prepare one.json two.yaml --replace-all --out-dir=prepared
```

The review file has private values in it, so keep that file private. `--recipe`, `--save-recipe`, `--rules` and `--report` help with repeated work. In the TUI, press **P** from Tools. [CLI file utilities](/info/cli-files.html#prepare-and-convert-without-a-tool) has more.
:::

<!--i:eti-film-->
## Audio and video

- **[Trim](/t/trim)** cuts audio and video at exact points. It can also rotate a clip, remove the audio, make a GIF, take a **Poster frame** or shrink the file for sharing.
- **[Clean](/t/clean)** removes noise, hum, clicks and echo from a recording, trims silent edges and sets the loudness.
- **[Audiogram](/t/audiogram)** records a voice note of up to ten minutes and shows it as a waveform.
- **[Script audio](/#/script)** turns a written script into a spoken clip. The card appears only where the device can make speech.

::: warning Exact can keep frames from before your start
An MP4 or MOV cut with **Exact** still has hidden frames from before your start, and some editors and upload sites show them. Choose **Re-encode** when nothing before the start may stay in the file.
:::

::: details Exact, Re-encode and Fast cuts
A copy can only begin on a key frame.

- **Exact**, the default, copies from the key frame before your start in an MP4 or MOV. A WebM or MKV picture is re-encoded.
- **Re-encode** always re-encodes the picture.
- **Fast** copies without re-encoding and may start a little early.

A GIF can be up to 15 seconds. **Sharing size** is 1080p, 720p or 480p, and **Size limit (MB)** aims for a file size. **Extract audio** saves M4A, Opus or WAV.
:::

::: details Clean: repairs, loudness and formats
**Voice cleanup** uses a speech model on your device. **Repair without a model** treats steady noise, mains hum, harsh s sounds, clicks and room echo. It needs no download and also [runs in the terminal](/info/cli-files.html#clean-or-convert-a-file) on WAV files.

**Loudness** has podcast (-16 LUFS), streaming (-14 LUFS) and broadcast (-23 LUFS) settings, with peaks under -1 dBTP. Save the sound as WAV, MP3, M4A or Opus. A video keeps its picture and gets the cleaned sound.
:::

::: details Record a voice note
Open [Audiogram](/t/audiogram) and press **Warm the mic**. The level bar and tips show when you are too quiet, too loud or in a noisy room. Press **Record**, speak, then press **Stop**.

**Target level** is soft, normal or loud, to match how you speak. Export the sound alone as MP3, WAV, M4A or Opus, or the card as a video.
:::

::: details Turn a script into speech
1. Open [Script audio](/#/script) and write or paste a script. Markdown works, and code blocks and pictures are not read.
2. Choose a voice and a speed. **Blend with** mixes in a second voice.
3. Add **Sound marks** for a breath, a pause, a question or a slower sentence.
4. Press **Generate speech**, then **Save to your uploads**.

The first run downloads the voice model, with the size shown before you start. The script is not uploaded. A script over about five thousand characters gets a warning. The saved WAV is marked as AI-generated and signed ([why](/info/ai-features.html)). Open a saved clip again to change the script: **Save changes to this clip** updates every document that uses the clip.
:::

<!--i:eti-package-->
## Get the contents out

### Unpack

[Unpack](/#/unpack) opens a design file and lists its words, logos, pictures, fonts, colours and attachments. Download the ones you need, or send logos and colours to [Design System Setup](/info/brand-studio.html). [From brand guidelines to a design system](/info/onboard-a-brand.html#marks) shows the steps for a guidelines PDF.

::: details What comes out of each file type
- **PDF, Illustrator and PowerPoint:** words, logos, pictures, fonts and colours.
- **SVG:** text and logos, with fonts by name only.
- **InDesign** `.idml` and `.indd`: text and font names. Linked pictures are counted, not fetched.
- **Affinity:** page pictures, text, colours and font names.
- **Penpot:** embedded pictures.
- **Photoshop and GIMP:** each layer as a PNG, and text from Photoshop type layers.

Unpack also opens Figma `.fig` files and HTML pages. Text that was converted to outlines, or a scanned page, has no words to take out. For a scan, use [Read and extract](#read-and-extract).
:::

::: details Hidden words, fonts and limits
When dark or white boxes cover words in a file, Unpack shows a notice with the hidden words. **Drawings** lists tables, panels and other artwork that does not look like a logo. A font in a PDF is often a subset with only some of its characters, and Unpack marks these. A missing embedding restriction is not a licence.

Unpack reads up to 400 pages and 120 MB. It looks for logos on the first 40 pages, 40 at a time, and **More marks** continues. A logo over 4 MB cannot be sent to Design System Setup, so download the SVG. `lolly unpack guidelines.pdf --out-dir=out --pages=4-6` reads any range from a terminal.
:::

### Read and extract

[Read and extract](/#/extract) gets the words, tables and pictures out of a PowerPoint, PDF or Photoshop file in reading order. Save them as text, Markdown or JSON. On a scanned page, press **Read the text on this device**.

::: details Long files and scans
**Character budget** sets how much to read, and **Continue** reads on from there. **Recognised text** can leave out words the text reader was unsure of. Each block from a scan has the model and its confidence beside the text. Macros and scripts in the file never run. `lolly read --extract` does the same in the [CLI](/info/cli.html).
:::

### Text

[Text](/t/text-helper) is an editor with emoji and font characters to copy, writing checks, find and replace, JSON, YAML and TOML conversion and ASCII lettering. To start a new text or Markdown file, open [Write](/t/write).

::: details Saving, large files and logs
**Open in Text** in Assets, Projects or Verify opens a text file here. **Save changes** updates your asset under the same ID, and **Save a copy** keeps both. If the source changed after you opened the text, Lolly does not overwrite the new version. Files can be up to 4 MiB.

Paste a log to filter by text, severity, source and time. **AI synopsis** picks original lines and **AI rewrite** suggests new wording, both with an optional model on your device. Check their results. The model downloads only when you ask.
:::

<!--i:eti-eye-->
## See what changed

[Compare](/#/compare) shows two versions side by side: text, JSON, YAML, tables, pictures and PDF pages. For Word, PowerPoint and PDF files it compares the words. Your files are not changed, saved or sent.

::: details Reports and private values
Changed values start folded. A downloaded report has only the summary until you choose **Include source names, paths and values**.
:::

::: details YAML structure
Keys match by name in any order. Lists match by position or by an ID you choose. Comments, quotes and formatting are not compared, so choose **Text** for those. Tags, anchors, aliases, merge keys and files with several documents are refused. Each side can be up to 2 MiB, 64 levels deep and 20,000 nodes.
:::

::: details Tables
Sheets and columns match by name. Choose a **Row key**, a column with a different value in each row, to find moved, added and removed rows. Without one, rows match by position. Formulas are not calculated and formatting is not compared. Each side can have 16 sheets, 10,000 rows, 256 columns and 100,000 cells, and a CSV or TSV can be up to 2 MiB.
:::

::: details Documents
**Document alignment** matches parts by reading position, by exact text or by PowerPoint slide ID. A scan has no words to compare. Appearance, formulas, drawings and charts are not compared.

For two PDFs from Assets, choose **Extracted document text** to compare the words and not the pictures. For a Word file from **Recent file operations**, the first comparison is of its properties. Each side can be up to 32 MiB, 64 PDF pages, 200 slides or 2,000 blocks of text. Anything that was skipped is reported as partial. The [parser inventory](/info/parser-inventory.html) lists every limit.
:::

<!--i:eti-palette-->
## Colour

- **[Colour Lab](/#/lab)** reports on one colour: every notation, a scale of tones, the screens that can show the colour and its contrast.
- **[Contrast](/t/contrast-check)** checks one text and background pair, or every pair in your palette, against WCAG 2.1 and APCA.

![Lolly Colour Lab reporting on Display-P3 red: the Set a colour step with the picker, its notation card and the brand's swatches, then the start of Plotted on a colour space](/t/url-shot?url=%2F%23%2Flab%3Fc%3Dcolor%28display-p3%25201%25200%25200%29&width=1440&height=1100&dpi=192&waitMs=2600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&walker=1&format=svg&dark=1&filename=util-colour-lab)

The address of Colour Lab follows the colour you choose, so a link opens the same report. Wide-gamut colours such as `color(display-p3 1 0 0)` are not reduced to sRGB.

::: details Your own ICC profiles
Compare a colour with sRGB, Display-P3, Rec.2020 or a press profile you load. The profile is stored on this device and included in your data export. *Clear all my data* removes the profile. This is also where you load the CMYK profile for a PDF/X-4 export ([URL Mode](/info/url-mode.html)).
:::

<!--i:eti-table-->
## Spreadsheets

[Spreadsheet](/#/data) opens `.xlsx`, `.csv`, `.tsv` and `.json` files without Excel or an internet connection. Edit cells in place, then use **Download as** for CSV, Excel, JSON or TSV.

::: warning A download keeps values only
Styles, merged cells, charts and the other sheets are not in the download. Dates, currency and percentages look as they do in Excel, and formulas show their results. The file is not kept, so download your edits before you leave the page.
:::

A sheet shows up to 200,000 rows and two million cells. A banner appears when part of the file is not shown.

<!--i:eti-monitor-->
## Decks

[Rebrand](/#/rebrand) moves a PowerPoint or PDF deck onto your design system. You review each slide before the deck opens in Lolly Design. **Keep the design** swaps only the theme, colours and fonts of a PowerPoint deck. [Rebrand a deck](/info/rebrand.html) has the steps.

<!--i:eti-badge-check-->
## Check where a file came from

[Verify](/#/verify) also reads Content Credentials. [Verify It Yourself](/info/verify-yourself.html) has the steps.

::: details Add your credentials to a file
**Add your credentials** signs your name, contact, copyright, licence and title into an image, PDF, video or audio file. Only the fields you fill in are written, and earlier credentials are kept. A JPEG, PNG or WebP also gets Lolly's Imprint. The invisible watermark is added only when you tick its box.

With several files open, **Sign all** saves one ZIP and lists any file that could not be signed. Signing records your statement and that the file has not changed since. It does not show that the statement is true.
:::

<!--i:eti-sparkles-->
## More utilities

- **[Screen Capture](/t/screencap)** takes a screenshot or recording of your screen, a window or a browser tab.
- **[URL Screenshot](/t/url-shot)** captures a web page. In a browser it needs the [extension](/info/extension.html) for Chrome, Edge and other Chromium browsers. The desktop app does not.
- **[Annotate](/t/annotate)** adds arrows, boxes, numbered steps and callouts to a screenshot.
- **[QR Code](/t/qr-code?mode=scan)** reads a QR code or barcode when **Mode** is **Scan** ([QR codes](/info/qr-codes.html)).
- **[Countdown](/t/countdown-timer)** shows a live timer or makes a countdown video.
- **[Jump](/t/jump)** makes a one-link page with your links, heading, portrait and colours.
- **[Sandbox](/t/sandbox)** runs pasted HTML, CSS, JavaScript or a JSX component offline.
- **[Prompt Card](/t/prompt-card)** sets a long prompt as one picture for an AI model.

::: details Built into the app, or a tool
Convert, Compare, Prepare for sharing, Verify, Unpack, Read and extract, Rebrand, Colour Lab, Spreadsheet and Script audio are pages of the app. They work offline, do not save a session and do not keep the file you drop. Rebrand keeps each deck as a project, and Convert keeps finished copies.

The others are tools. A tool saves sessions, opens from a link and runs from the [CLI](/info/cli.html). You can star both kinds ([Your favourites](/info/favourites.html)).
:::

::: details Old links to retired tools
These tools were removed from the catalog, and bare old links open their replacement view or tool. On the command line, run `lolly prepare`, `lolly files convert`, `lolly pages` (`--operation=compress` or `--operation=sign`), `lolly audiogram`, `lolly qr-code` or `lolly rebrand`.

- Strip Hidden Data and Claim are part of [Verify](/#/verify).
- Convert Image and Convert Font are part of [Convert](/#/convert).
- Palette Lab is part of [Colour Lab](/#/lab).
- Compress and Sign are part of [Pages](/t/pages).
- Voice Recorder is part of [Audiogram](/t/audiogram).
- Scan is part of [QR Code](/t/qr-code?mode=scan).
- Theme swap is part of [Rebrand](/#/rebrand).
:::

---

**Related:** [Using Lolly](/info/using.html), [Search](/info/search.html) and [Export a file](/info/exporting.html).
